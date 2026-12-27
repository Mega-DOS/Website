// Validate the rendered manual against Core's monitor regression evidence.
// Mega-DOS contributors and OpenAI Codex.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { realpathSync } from 'node:fs'

const commandsPage = '/docs/commands/'
const hostPage = '/docs/host-controls/'
const sorted = (items) => [...items].sort()
const verbOf = (form) => form.split(' ')[0]
const anchorFor = (verb) => verb.replace(/^:/, '')

function groupForms(forms) {
  const group = new Map()
  for (const form of forms) {
    const verb = verbOf(form)
    if (!group.has(verb)) group.set(verb, new Set())
    group.get(verb).add(form)
  }
  return group
}

function coreSnapshot(core, revision) {
  const git = (...args) =>
    execFileSync('git', ['--no-optional-locks', '-C', core, ...args], { encoding: 'utf8' })
  assert.equal(
    realpathSync(core),
    realpathSync(git('rev-parse', '--show-toplevel').trim()),
    'MD_CORE must point to the checkout root',
  )
  const head = git('rev-parse', 'HEAD')
  assert.equal(revision, head, 'Rebuild with the selected Core revision')
  assert.equal(
    git('status', '--porcelain', '--untracked-files=no'),
    '',
    'Clean Core checkout required',
  )
  const files = new Map()
  return (file) => {
    if (!files.has(file)) files.set(file, git('show', `${head.trim()}:${file}`))
    return files.get(file)
  }
}

function guestCommands(help) {
  assert(help.endsWith('\r\n*'), 'Monitor evidence must contain the help reply and prompt')
  const helpForms = help.slice(0, -3).split(/\r\n| {2,}| \| /)
  const forms = []
  const tests = []
  for (const form of helpForms) {
    if (
      /^\(.+\)$/.test(form) ||
      form === 'BREAK suspends' ||
      form === 'privileged, no return or BREAK'
    )
      continue
    // Each go alternative carries its own explanation, e.g. "go takeover (DMA)".
    const go = /^(go \S+) \([^)]+\)$/.exec(form)
    const test = /^test ([a-z][a-z\d-]*)$/.exec(form)
    // Help shows the shared argument list once and uses literal bytes for put.
    const combined = /^((?:[a-z]+ \/ )*[a-z]+ \/ [a-z]+)( .+)$/.exec(form)
    const put = /^(put \S+) (?:[\dA-Fa-f]{2} )*[\dA-Fa-f]{2}$/.exec(form)
    if (go) {
      forms.push(go[1])
    } else if (combined) {
      forms.push(...combined[1].split(' / ').map((verb) => verb + combined[2]))
    } else if (put) {
      forms.push(put[1] + ' hexbytes')
    } else if (test) {
      tests.push(test[1])
      forms.push('test')
    } else {
      forms.push(form)
    }
  }
  return { forms: groupForms(forms), tests }
}

function renderedForms(pages, path) {
  const $ = pages.get(path)
  const commands = new Map()
  for (const heading of $('.prose h3')) {
    const verb = $(heading).text()
    const intro = $(heading).next()
    assert(!commands.has(verb), `Duplicate reference entry for ${verb}`)
    assert.equal($(heading).attr('id'), anchorFor(verb), `Anchor for ${verb}`)
    assert(intro.find('a[href^="/docs/stage-0/#"]').length, `No concept for ${verb}`)
    const codes = intro
      .find('code')
      .toArray()
      .map((code) => $(code).text())
    assert.equal(verbOf(codes[0] ?? ''), verb, `Signature for ${verb}`)
    commands.set(
      verb,
      codes.filter((form) => verbOf(form) === verb),
    )
  }
  return commands
}

function compareForms(documented, evidence, label) {
  assert.deepEqual(sorted(documented.keys()), sorted(evidence.keys()), label)
  for (const [verb, forms] of documented)
    assert.deepEqual(sorted(forms), sorted(evidence.get(verb)), `Signature for ${verb}`)
}

function checkExample(line, { commands, controls, tests }, message) {
  const [verb, ...args] = line.split(/\s+/)
  const forms = commands.get(verb) ?? controls.get(verb)
  assert(forms, message)
  if (verb === 'put') {
    const bytes = args.slice(1)
    assert(
      bytes.length && (bytes.join(' ') === '-' || bytes.every((b) => /^(?:[\da-f]{2})+$/i.test(b))),
      message,
    )
    return
  }
  if (verb === 'test') {
    assert(args.length === 1 && tests.includes(args[0]), message)
    return
  }
  assert(
    forms.some((form) => {
      const slots = form.split(' ').slice(1)
      return (
        args.length >= slots.filter((slot) => !slot.startsWith('[')).length &&
        args.length <= slots.length
      )
    }),
    message,
  )
}

function checkTutorials(pages, docs, reference, source, examples) {
  const { commands, controls } = reference
  const accepted = new Set(examples?.accepted)
  const refused = new Set(examples?.refused)
  let targets
  for (const path of docs) {
    if (path === commandsPage || path === hostPage) continue
    const $ = pages.get(path)
    if ($('article .eyebrow').text() !== 'Learn')
      assert($('.prose a[href^="/docs/stage-0/#"]').length, `${path} needs a concept link`)
    const requests = []
    for (const code of $('.prose :not(pre) > code')) {
      const verb = verbOf($(code).text())
      if (verb.startsWith(':'))
        assert(controls.has(verb), `Unknown host control in ${path} ${verb}`)
      if (commands.has(verb.toLowerCase()))
        assert(commands.has(verb), `Wrong-case guest request in ${path} ${verb}`)
      const target = commands.has(verb) ? commandsPage : controls.has(verb) ? hostPage : null
      if (target)
        assert.equal(
          $(code).parent().attr('href'),
          target + '#' + anchorFor(verb),
          `${path} ${verb}`,
        )
    }
    for (const code of $('.prose pre code')) {
      const block = $(code).text().replace(/\n$/, '')
      if ($(code).hasClass('language-sh')) {
        execFileSync('sh', ['-n'], { input: block })
        if (source) {
          targets ??= new Set(source('Makefile').match(/^[a-z][a-z-]*(?=:)/gm))
          for (const [, name] of block.matchAll(/^make\s+([^\s]+)/gm))
            assert(targets.has(name), `${path} unknown Make target ${name}`)
        }
        continue
      }
      const negative = $(code).hasClass('language-monitor-refusal')
      assert(negative || $(code).hasClass('language-text'), `${path} unclassified example`)
      for (const line of block.split('\n')) {
        const message = `${path} ${line}`
        requests.push(line)
        if (examples)
          assert((negative ? refused : accepted).has(line), `Untested example in ${message}`)
        if (!controls.has(verbOf(line)))
          assert(/^[ -~]{1,79}$/.test(line), `Invalid example in ${message}`)
        if (!negative && !examples) checkExample(line, reference, `Invalid example in ${message}`)
      }
    }
    if (examples) {
      const lesson = path.split('/')[2]
      assert.deepEqual(requests, examples.lessons[lesson] ?? [], 'Lesson requests for ' + path)
    }
  }
}

function checkCoreLinks(pages, source) {
  for (const [path, $] of pages) {
    for (const a of $('main a[href]')) {
      const href = $(a).attr('href')
      // Links pinned to a historical commit have their own source tree.
      const match =
        /^https:\/\/github\.com\/Mega-DOS\/Core\/blob\/main\/([^?#]+)(?:\?[^#]*)?(?:#(.+))?$/.exec(
          href,
        )
      const root = /^https:\/\/github\.com\/Mega-DOS\/Core\/?#(.+)$/.exec(href)
      if (!match && !root) continue
      const [, target, hash] = match ?? [href, 'docs/README.md', root[1]]
      const file = decodeURIComponent(target)
      const message = `${path} links to missing ${href}`
      let markdown
      try {
        markdown = source(file)
      } catch {
        assert.fail(message)
      }
      if (!hash) continue
      const anchor = decodeURIComponent(hash)
      const headings = Array.from(markdown.matchAll(/^#{1,6} (.+)$/gm), ([, title]) =>
        title
          .toLowerCase()
          .replace(/[^\w -]/g, '')
          .replaceAll(' ', '-'),
      )
      const aliases = Array.from(markdown.matchAll(/<a\s+(?:name|id)="([^"]+)"/g), ([, id]) => id)
      assert(headings.includes(anchor) || aliases.includes(anchor), message)
    }
  }
}

export function checkMonitorManual(pages, docs, core, revision) {
  const commands = renderedForms(pages, commandsPage)
  const controls = renderedForms(pages, hostPage)
  const $ = pages.get(commandsPage)
  const tests = $('.prose tbody tr td:first-child')
    .toArray()
    .map((td) => $(td).text())
  const source = core && coreSnapshot(core, revision)
  let examples
  if (source) {
    const evidence = JSON.parse(source('docs/test/monitor.json'))
    const help = guestCommands(evidence.help)
    compareForms(commands, help.forms, 'Command coverage')
    compareForms(controls, groupForms(evidence.host), 'Host control coverage')
    assert.deepEqual(sorted(tests), sorted(help.tests), 'Test subcommands')
    examples = evidence.examples
    assert(
      Array.isArray(examples?.accepted) && Array.isArray(examples?.refused),
      'Missing monitor example evidence',
    )
    checkCoreLinks(pages, source)
  }
  checkTutorials(pages, docs, { commands, controls, tests }, source, examples)
  return { verbs: commands.size, controls: controls.size }
}
