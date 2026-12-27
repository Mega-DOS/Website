// Mega-DOS contributors and OpenAI Codex.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { type TestContext } from 'node:test'
import { load } from 'cheerio'
import { checkMonitorManual } from '../scripts/monitor-manual.mjs'

const commands = '/docs/commands/'
const host = '/docs/host-controls/'
const tutorial = '/docs/quick-start/'
const coreGuide = 'https://github.com/Mega-DOS/Core/blob/main/docs/README.md#run-the-monitor'
const section = (name: string, ...forms: string[]) =>
  `<h3 id="${name.replace(/^:/, '')}">${name}</h3><p>${forms.map((form) => `<code>${form}</code>`).join(' ')} <a href="/docs/stage-0/#machine-monitor">Monitor</a></p>`
const article = (html: string) =>
  load(
    `<main><article><p class="eyebrow">Learn</p><div class="prose">${html}</div></article></main>`,
  )

function fixture(t: TestContext, help = 'help  test fail  status\r\n*') {
  const core = mkdtempSync(join(tmpdir(), 'website-monitor-'))
  t.after(() => rmSync(core, { recursive: true, force: true }))
  const git = (...args: string[]) =>
    execFileSync('git', ['-C', core, ...args], { encoding: 'utf8' })
  const commit = (message: string) => {
    git('add', '.')
    git(
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.org',
      'commit',
      '--quiet',
      '-m',
      message,
    )
    return git('rev-parse', 'HEAD')
  }
  git('init', '--quiet')
  mkdirSync(join(core, 'docs/test'), { recursive: true })
  writeFileSync(join(core, 'docs/README.md'), '## Run the monitor\n')
  writeFileSync(
    join(core, 'docs/test/monitor.json'),
    JSON.stringify({
      help,
      host: [':break'],
      examples: {
        accepted: ['help', 'test fail'],
        refused: ['test FAIL'],
        lessons: { 'quick-start': ['help'] },
      },
    }),
  )
  writeFileSync(join(core, 'monitor.c'), '/* Example handler */\n')
  const revision = commit('Monitor evidence')
  const guest = [section('help', 'help'), section('status', 'status'), section('test', 'test')]
  const subcommands = '<table><tbody><tr><td><code>fail</code></td></tr></tbody></table>'
  const pages = new Map([
    [commands, article(guest.join('') + subcommands)],
    [host, article(section(':break', ':break'))],
    [
      tutorial,
      article(`<a href="${coreGuide}">Core</a><pre><code class="language-text">help</code></pre>`),
    ],
  ])
  return { core, git, commit, revision, guest, subcommands, pages }
}

test('duplicate command entries cannot hide behind a matching signature', (t) => {
  const { core, revision, pages, guest, subcommands } = fixture(t)
  pages.set(commands, article(guest.join('') + guest[0] + subcommands))
  assert.throws(
    () => checkMonitorManual(pages, [tutorial], core, revision),
    /Duplicate reference entry/,
  )
})

test('the checker rejects a guest verb missing from the rendered reference', (t) => {
  const { core, revision, guest, subcommands, pages } = fixture(t)
  pages.set(commands, article(guest.filter((_, i) => i !== 1).join('') + subcommands))
  assert.throws(() => checkMonitorManual(pages, [tutorial], core, revision), /Command coverage/)
})

test('the checker rejects a signature that disagrees with help', (t) => {
  const { core, revision, guest, subcommands, pages } = fixture(t)
  guest[1] = section('status', 'status address')
  pages.set(commands, article(guest.join('') + subcommands))
  assert.throws(() => checkMonitorManual(pages, [tutorial], core, revision), /Signature for status/)
})

test('the checker rejects a wrong-case test subcommand in the reference', (t) => {
  const { core, revision, guest, subcommands, pages } = fixture(t)
  pages.set(commands, article(guest.join('') + subcommands.replace('>fail<', '>FAIL<')))
  assert.throws(() => checkMonitorManual(pages, [tutorial], core, revision), /Test subcommands/)
})

test('overloads, literal put bytes and grouped COM1 transfer signatures follow help', (t) => {
  const { core, revision, guest, subcommands, pages } = fixture(
    t,
    'help  test fail  status\r\n' +
      'exam address  exam name offset  (hex, up to 64 bytes)\r\n' +
      'put name 48 31 C0  (or 4831C0, - for zero bytes)\r\n' +
      'run name [input [output [log]]]  (- omits a stream)  BREAK suspends\r\n' +
      'load / save / dump name [frames]  (binary COM1)\r\n*',
  )
  guest.push(
    section('exam', 'exam name offset', 'exam address'),
    section('put', 'put name hexbytes'),
    section('run', 'run name [input [output [log]]]'),
    section('load', 'load name [frames]'),
    section('save', 'save name [frames]'),
    section('dump', 'dump name [frames]'),
  )
  pages.set(commands, article(guest.join('') + subcommands))
  assert.doesNotThrow(() => checkMonitorManual(pages, [tutorial], core, revision))
})

test('both go alternatives are required and the privilege warning is not a command', (t) => {
  const { core, revision, guest, subcommands, pages } = fixture(
    t,
    'help  test fail  status\r\ngo address (hex scratch) | go takeover (DMA)  privileged, no return or BREAK\r\n*',
  )
  const check = (...forms: string[]) => {
    pages.set(commands, article(guest.join('') + section('go', ...forms) + subcommands))
    checkMonitorManual(pages, [tutorial], core, revision)
  }
  assert.doesNotThrow(() => check('go address', 'go takeover'))
  assert.throws(() => check('go address'), /Signature for go/)
  assert.throws(() => check('go takeover'), /Signature for go/)
})

test('the checker rejects a colon control missing from the host interface', (t) => {
  const { core, revision, pages } = fixture(t)
  pages.set(host, article(section(':break', ':break') + section(':reset', ':reset')))
  assert.throws(
    () => checkMonitorManual(pages, [tutorial], core, revision),
    /Host control coverage/,
  )
})

test('a verified wrong-case refusal cannot appear as a normal request', (t) => {
  const { core, revision, pages } = fixture(t)
  pages.set(tutorial, article('<pre><code class="language-text">test FAIL</code></pre>'))
  assert.throws(
    () => checkMonitorManual(pages, [tutorial], core, revision),
    /Untested example.*test FAIL/,
  )
})

test('the checker rejects a missing Core fragment in an active blog link', (t) => {
  const { core, revision, pages } = fixture(t)
  pages.set('/blog/example/', article(`<a href="${coreGuide}-old">Core guide</a>`))
  assert.throws(
    () => checkMonitorManual(pages, [tutorial], core, revision),
    /links to missing.*run-the-monitor-old/,
  )
})

test('a moved handler passes after rebuild and the old rendered Core revision fails', (t) => {
  const { core, revision, pages, commit } = fixture(t)
  mkdirSync(join(core, 'monitor'))
  renameSync(join(core, 'monitor.c'), join(core, 'monitor/commands.c'))
  const moved = commit('Move the handler without changing behavior')
  pages.set(
    '/blog/history/',
    article(
      `<a href="https://github.com/Mega-DOS/Core/blob/${revision.trim()}/monitor.c">Historical handler</a>`,
    ),
  )
  assert.throws(
    () => checkMonitorManual(pages, [tutorial], core, revision),
    /selected Core revision/,
  )
  assert.doesNotThrow(() => checkMonitorManual(pages, [tutorial], core, moved))
})

test('a changed Core worktree cannot borrow the committed evidence', (t) => {
  const { core, revision, pages } = fixture(t)
  writeFileSync(join(core, 'monitor.c'), '/* Changed behavior */\n')
  assert.throws(() => checkMonitorManual(pages, [tutorial], core, revision), /Clean Core checkout/)
})

test('inline host requests and the order of the lesson are checked', (t) => {
  const { core, revision, pages } = fixture(t)
  pages.set(tutorial, article('<a href="/docs/host-controls/#break"><code>:BREAK</code></a>'))
  assert.throws(() => checkMonitorManual(pages, [tutorial], core, revision), /Unknown host/)
  pages.set(tutorial, article('<pre><code class="language-text">help\nhelp</code></pre>'))
  assert.throws(() => checkMonitorManual(pages, [tutorial], core, revision), /Lesson/)
})

test('a broken introduction link cannot escape the Core check', (t) => {
  const { core, revision, pages } = fixture(t)
  pages.set(tutorial, article('<a href="https://github.com/Mega-DOS/Core#missing">Core</a>'))
  assert.throws(() => checkMonitorManual(pages, [tutorial], core, revision), /missing/)
})
