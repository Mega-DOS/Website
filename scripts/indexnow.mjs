// Mega-DOS contributors and OpenAI Codex. No browser code or visitor data.
import { createHash } from 'node:crypto'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'

const origin = 'https://mega-dos.dev'
const inventory = '/page-versions.json'
const endpoint = 'https://api.indexnow.org/indexnow'

export function fingerprint(content, revision) {
  // The importer pins every source link and credit to the selected design commit.
  if (revision) {
    for (const kind of ['blob', 'tree', 'raw']) {
      const prefix = 'https://github.com/Mega-DOS/MD-Design/' + kind + '/'
      content = content.replaceAll(prefix + revision, prefix + 'HEAD')
    }
    content = content.replaceAll('MD-Design at ' + revision.slice(0, 7), 'MD-Design at HEAD')
  }
  return createHash('sha256').update(content).digest('hex')
}

function canonical(path) {
  const url = new URL(path, origin)
  if (
    url.origin !== origin ||
    url.href !== origin + path ||
    url.search ||
    url.hash ||
    !path.startsWith('/') ||
    !path.endsWith('/')
  )
    throw Error('Expected a canonical Mega-DOS page')
  return url.href
}

function validate(pages) {
  if (!Object.hasOwn(pages, '/')) throw Error('Missing homepage in inventory')
  for (const [path, digest] of Object.entries(pages)) {
    canonical(path)
    if (typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest))
      throw Error('Invalid page fingerprint')
  }
}

export function changes(before, after) {
  if (Object.keys(before).length) validate(before)
  validate(after)
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((path) => before[path] !== after[path])
    .sort()
}

function request(url, init) {
  return fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(15000) })
}

// Read the previous inventory before Pages replaces it. Only a 404 bootstraps a new site.
export async function plan(current, send = request) {
  const response = await send(origin + inventory + '?before=' + Date.now())
  let previous = {}
  if (response.status !== 404) {
    if (response.status !== 200) throw Error('Inventory request returned HTTP ' + response.status)
    previous = await response.json()
    validate(previous)
  }
  return { version: fingerprint(current), paths: changes(previous, JSON.parse(current)) }
}

export async function notify({ version, paths }, key, send = request, attempts = 1) {
  if (!paths.length) return
  if (paths.length > 10000) throw Error('IndexNow batch exceeds 10,000 URLs')
  const urlList = paths.map(canonical)
  // Pages can take a few seconds to propagate. Retry reads only, never a submitted POST.
  for (let i = 1; ; i++) {
    const live = await send(origin + inventory + '?version=' + version + '&attempt=' + i)
    if (live.status === 200 && fingerprint(await live.text()) === version) {
      const proof = await send(origin + '/' + key + '.txt')
      if (proof.status === 200 && (await proof.text()) === key) break
    }
    if (i >= attempts)
      throw Error(
        'Published inventory or IndexNow verification file differs from the checked build',
      )
    await delay(5000)
  }
  const result = await send(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(origin).host, key, urlList }),
  })
  if (![200, 202].includes(result.status)) throw Error('IndexNow returned HTTP ' + result.status)
  return result.status
}

async function main() {
  const key = process.env.INDEXNOW_KEY
  if (!key || !/^[0-9a-f]{32}$/.test(key))
    throw Error('Expected a 32-digit hexadecimal INDEXNOW_KEY')
  if (process.argv[2] === 'prepare') {
    writeFileSync('dist/' + key + '.txt', key)
    const batch = await plan(readFileSync('dist' + inventory, 'utf8'))
    appendFileSync(process.env.GITHUB_OUTPUT, 'batch=' + JSON.stringify(batch) + '\n')
    console.log(batch.paths.length + ' public pages changed.')
  } else if (process.argv[2] === 'submit') {
    if (!process.env.BATCH)
      throw Error('Missing IndexNow batch. Check the preparation step in the website build.')
    const batch = JSON.parse(process.env.BATCH)
    const status = await notify(batch, key, request, 6)
    const result = status === 202 ? 'HTTP 202, key validation pending' : 'HTTP 200, received'
    const message = status
      ? 'IndexNow received ' + batch.paths.length + ' URLs (' + result + ').'
      : 'No public page changes. Skipped IndexNow.'
    console.log(message)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, message + '\n')
  } else throw Error('Expected prepare or submit')
}

if (import.meta.main) await main()
