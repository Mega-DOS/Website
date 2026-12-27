// Mega-DOS contributors and OpenAI Codex.
import assert from 'node:assert/strict'
import test from 'node:test'
import { changes, fingerprint, notify, plan } from '../scripts/indexnow.mjs'

const site = 'https://mega-dos.dev'
const key = 'abcd1234'.repeat(4)
const home = fingerprint('Home')
const page = fingerprint('Page')
const live = JSON.stringify({ '/': home, '/new/': page })
const previous = { '/': home, '/old/': page }

test('IndexNow compares the whole public inventory, including removals and undated indexes', () => {
  assert.deepEqual(changes({}, JSON.parse(live)), ['/', '/new/'])
  assert.deepEqual(changes(previous, JSON.parse(live)), ['/new/', '/old/'])
  assert.deepEqual(changes(previous, previous), [])
  assert.deepEqual(changes(previous, { ...previous, '/': page }), ['/'])
  for (const bad of [
    '//other.example/',
    '/docs/?x=/',
    '/blog/#x/',
    '/a/../',
    '/404.html',
    'https://outside.example/',
  ])
    assert.throws(() => changes({ ...previous, [bad]: home }, previous))
  assert.throws(() => changes({ '/': 'bad' }, previous))
  assert.throws(() => changes(previous, {}))
})

test('changing only the pinned design revision leaves the page fingerprint alone', () => {
  const doc = (rev: string, title = 'Memory') =>
    fingerprint(
      '<a href="https://github.com/Mega-DOS/MD-Design/tree/' +
        rev +
        '">MD-Design at ' +
        rev.slice(0, 7) +
        '</a>' +
        title,
      rev,
    )
  const a = 'a'.repeat(40)
  const b = 'b'.repeat(40)
  assert.equal(doc(a), doc(b))
  assert.notEqual(doc(a), doc(b, 'Boot policy'))
  assert.notEqual(fingerprint('some ' + a, a), fingerprint('some ' + b, b))
})

test('only a missing inventory allows the initial full submission', async () => {
  const first = await plan(live, async () => new Response('', { status: 404 }))
  assert.deepEqual(first.paths, ['/', '/new/'])
  await assert.rejects(plan(live, async () => new Response('', { status: 503 })))
  await assert.rejects(plan(live, async () => new Response('{}')))
})

test('only verified live changes reach the global endpoint in one POST', async () => {
  const batch = await plan(live, async () => Response.json(previous))
  const sent: string[] = []
  const request = async (url: string, init?: RequestInit) => {
    if (url === site + '/' + key + '.txt') return new Response(key)
    if (url.startsWith(site + '/page-versions.json')) return new Response(live)
    assert.equal(url, 'https://api.indexnow.org/indexnow')
    assert.equal(init?.method, 'POST')
    const payload = JSON.parse(String(init?.body))
    assert.equal(payload.host, 'mega-dos.dev')
    assert.equal(payload.key, key)
    sent.push(...payload.urlList)
    return new Response('', { status: 202 })
  }
  assert.equal(await notify(batch, key, request), 202)
  assert.deepEqual(sent, [site + '/new/', site + '/old/'])
  await notify({ ...batch, paths: [] }, key, request)
  assert.equal(sent.length, 2)
})

test('wrong host, mismatched build, missing proof and refused submissions fail closed', async () => {
  const batch = await plan(live, async () => Response.json(previous))
  let posts = 0
  for (const [inventory, proof, status] of [
    ['old', key, 200],
    [live, 'bad', 200],
    [live, key, 403],
  ] as const) {
    const request = async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        posts++
        return new Response('', { status })
      }
      return new Response(url.includes('page-versions.json') ? inventory : proof)
    }
    await assert.rejects(notify(batch, key, request))
    await assert.rejects(notify({ ...batch, paths: ['//outside.example/'] }, key, request))
  }
  assert.equal(posts, 1)
})
