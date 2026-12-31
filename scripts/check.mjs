// Inspect the public files without depending on Astro's internal data store.
// Mega-DOS contributors and OpenAI Codex.
import assert from 'node:assert/strict'
import { existsSync, globSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { load } from 'cheerio'
import { SaxesParser } from 'saxes'
import { renderCards } from './cards.mjs'
import { checkMonitorManual } from './monitor-manual.mjs'
import { checkDesignExample } from './design-examples.mjs'
import { fingerprint } from './indexnow.mjs'
import { feedId } from '../src/lib/feeds.ts'

const read = (path) => readFileSync('dist' + path, 'utf8')
const files = globSync('**/*.html', { cwd: 'dist' })
assert(files.length, 'Build the website with pnpm build first')
const pages = new Map(
  files.map((file) => ['/' + file.replace(/index\.html$/, ''), load(read('/' + file))]),
)
const page = (path) => {
  assert(pages.has(path), 'Missing page ' + path)
  return pages.get(path)
}
const origin = new URL(page('/')('link[rel=canonical]').attr('href')).origin
assert.equal(origin, 'https://mega-dos.dev', 'Production canonical host')
const schemaOf = ($) => JSON.parse($('script[type="application/ld+json"]').text())
const values = ($, selector, key = 'href') =>
  $(selector)
    .toArray()
    .map((el) => $(el).attr(key))
const sorted = (items) => [...items].sort()
const inventory = new Set()
const cards = []
const index = JSON.parse(read('/search.json'))
const byURL = new Map(index.map((item) => [item.url, item]))
const articles = []
const feeds = new Map()

function checkLink(from, raw) {
  const url = new URL(raw, origin + from)
  if (
    url.hostname === 'github.com' &&
    /^\/Mega-DOS\/(?:MD-(?:Core|Design)|mega-dos\.github\.io)(?:[/?#]|$|\.git$)/i.test(url.pathname)
  )
    assert.fail(from + ' links to a retired repository name ' + raw)
  if (url.origin !== origin) return
  const path = decodeURIComponent(url.pathname)
  if (!pages.has(path)) {
    assert(existsSync('dist' + path) && !path.endsWith('/'), from + ' links to missing ' + raw)
    return
  }
  if (url.hash)
    assert(
      values(page(path), '[id]', 'id').includes(decodeURIComponent(url.hash.slice(1))),
      from + ' links to missing ' + raw,
    )
}

function checkMeta(path, $) {
  const meta = Object.fromEntries(
    $('meta[content]')
      .toArray()
      .map((node) => [$(node).attr('name') ?? $(node).attr('property'), $(node).attr('content')]),
  )
  const schema = schemaOf($)
  const { name, description } = schema
  const image = meta['og:image']
  assert.equal(meta.robots, 'max-image-preview:large', path)
  assert.equal($('meta[name=robots]').length, 1, path)
  const trail = (schema.mainEntityOfPage ?? schema).breadcrumb?.itemListElement
  if (path === '/') {
    assert.equal(schema['@type'], 'WebSite')
    assert.equal(schema.publisher.logo, origin + $('link[rel=icon]').attr('href'))
    assert.equal(trail, undefined)
  } else {
    assert(trail?.length >= 2, 'Missing breadcrumbs on ' + path)
    assert.equal(trail[0].item, origin + '/')
    assert.equal(trail.at(-1).item, origin + path)
    for (const [i, crumb] of trail.entries()) {
      assert.equal(crumb.position, i + 1, path)
      const target = page(new URL(crumb.item).pathname)
      assert.equal(crumb.item, target('link[rel=canonical]').attr('href'), path)
      assert.equal(crumb.name, schemaOf(target).name, path)
    }
  }
  for (const url of [schema.url, meta['og:url']]) assert.equal(url, origin + path, path)
  for (const key of ['twitter:title', 'og:title']) assert.equal(meta[key], $('title').text(), path)
  for (const key of ['description', 'twitter:description', 'og:description'])
    assert.equal(meta[key], description, path)
  assert(description && meta['og:image:alt'], path)
  assert.equal(meta['twitter:image:alt'], meta['og:image:alt'])
  assert.equal(meta['twitter:card'], 'summary_large_image')
  assert.deepEqual(
    ['width', 'height', 'type'].map((k) => meta['og:image:' + k]),
    ['1200', '630', 'image/png'],
  )
  assert(
    image.startsWith(origin + '/assets/cards/') &&
      /\/[0-9a-f]{16}\.png$/.test(new URL(image).pathname),
    path,
  )
  assert.equal(meta['twitter:image'], image)
  const artwork = $('meta[property="og:image"]').attr('data-artwork')
  if (artwork)
    assert(
      artwork.startsWith('/assets/') && existsSync('dist' + artwork),
      'Missing art for ' + path,
    )
  const illustration = $('article img')
    .filter((_, img) => $(img).attr('src') === artwork && Boolean($(img).attr('alt')?.trim()))
    .first()
  if (illustration.length)
    assert.equal(meta['og:image:alt'], schema.name + ' — ' + illustration.attr('alt').trim(), path)
  const hero = $('.post-hero')
  if (hero.length) assert(hero.attr('src') === artwork && hero.attr('alt')?.trim(), path)
  const home = path === '/'
  if (home) {
    assert.equal($('title').text(), name + ' · ' + schema.headline)
    assert(
      $('.pitch')
        .text()
        .trim()
        .startsWith(schema.headline + '.'),
    )
  }
  cards.push({
    path: 'dist' + new URL(image).pathname,
    artwork,
    home,
    hero: !!hero.length,
    title: home ? schema.headline : name.replace(/^(Spec|ADR) \d+ · /, ''),
    label: home ? 'Early work / In development' : (meta['article:section'] ?? 'Project'),
  })
  if (['BlogPosting', 'TechArticle'].includes(schema['@type'])) {
    if (schema.creditText !== undefined) {
      assert.equal(schema['@type'], 'BlogPosting', path)
      assert.equal(schema.author, undefined, 'Unexpected personal or team credit on ' + path)
      assert.equal(schema.creditText, meta.author, 'Software credit on ' + path)
      assert.equal($('article header .byline').text().trim(), meta.author, path)
    } else {
      assert(meta.author.includes(schema.author.name), 'Author byline on ' + path)
    }
    assert.equal(schema.mainEntityOfPage['@id'], origin + path)
    articles.push(path)
    const item = byURL.get(path)
    assert(item?.title === name && item.section && item.text.trim(), 'Invalid search entry ' + path)
    if (schema['@type'] === 'BlogPosting') {
      assert(item.text.includes(meta.author), 'Searchable byline on ' + path)
      assert.deepEqual(item.tags ?? [], schema.keywords ?? [], path)
      assert.deepEqual(item.tags ?? [], values($, 'meta[property="article:tag"]', 'content'), path)
      assert.equal(item.topic, $('header .topic').text() || undefined, path)
    }
  }
}

for (const [path, $] of pages) {
  assert.equal($('main h1').length, 1, path)
  if (path.startsWith('/design/')) {
    for (const code of $('main pre code')) {
      const lang = $(code)
        .attr('class')
        ?.match(/\blanguage-([\w-]+)/)?.[1]
      checkDesignExample(lang, $(code).text(), path)
    }
  }
  assert.equal($('link[rel=canonical]').attr('href'), origin + path, path)
  if (path === '/404.html') assert($('meta[name=robots][content=noindex]').length)
  else checkMeta(path, $)
  const ids = values($, '[id]', 'id')
  assert.equal(new Set(ids).size, ids.length, 'Duplicate IDs at ' + path)
  inventory.add(path)
  for (const id of values($, 'h1[id],h2[id],h3[id],h4[id],h5[id],h6[id],section[id]', 'id'))
    inventory.add(path + '#' + id)
  for (const key of ['href', 'src', 'data-index'])
    for (const url of values($, '[' + key + ']', key)) checkLink(path, url)
}
assert.deepEqual(
  sorted(index.map((item) => item.url)),
  sorted([...articles, '/security/']),
  'Search inventory',
)
assert.equal(new Set(cards.map((c) => c.path)).size, cards.length, 'Duplicate share cards')

function xml(path) {
  const raw = read(path)
  new SaxesParser({ xmlns: true, fileName: path }).write(raw).close()
  return load(raw, { xml: true })
}
assert.equal(
  read('/robots.txt'),
  'User-agent: *\nAllow: /\n\nSitemap: ' + origin + '/sitemap.xml\n',
)

// Pages must upload hidden files for RFC 9116. Reject any other hidden content.
const hidden = readdirSync('dist', { recursive: true })
  .map((file) => file.replaceAll('\\', '/'))
  .filter((file) => /(^|\/)\./.test(file))
assert.deepEqual(sorted(hidden), ['.well-known', '.well-known/security.txt'])
const contact = read('/.well-known/security.txt')
assert.equal(read('/security.txt'), contact)
const expiry = contact.match(/^Expires: (\d{4}-\d{2}-\d{2}T00:00:00Z)$/m)?.[1]
const lifetime = Date.parse(expiry) - Date.now()
assert(lifetime > 30 * 86400000 && lifetime < 365 * 86400000, 'security.txt expiration')
assert.equal(
  contact,
  [
    'Contact: mailto:security@mega-dos.dev',
    'Expires: ' + expiry,
    'Canonical: ' + origin + '/.well-known/security.txt',
    'Canonical: ' + origin + '/security.txt',
    'Policy: ' + origin + '/security/',
    'Preferred-Languages: en',
    '',
  ].join('\n'),
)
for (const mailbox of ['security', 'webmaster']) {
  const href = 'mailto:' + mailbox + '@mega-dos.dev'
  assert(values(page('/security/'), 'main a').includes(href), href)
  assert(values(page('/'), 'footer a').includes(href), href)
}
assert(values(page('/'), 'footer a').includes('/security/'))

const sitemap = xml('/sitemap.xml')
const publicPaths = [...pages.keys()].filter((path) => path !== '/404.html')
const locations = sitemap('urlset > url > loc')
  .toArray()
  .map((el) => sitemap(el).text())
assert.deepEqual(sorted(locations), sorted(publicPaths.map((p) => origin + p)), 'Sitemap')
assert.equal(
  sitemap('urlset').attr('xmlns:image'),
  'http://www.google.com/schemas/sitemap-image/1.1',
)
for (const entry of sitemap('urlset > url')) {
  const path = new URL(sitemap(entry).children('loc').text()).pathname
  const $ = page(path)
  const schema = schemaOf($)
  assert.equal(sitemap(entry).children('lastmod').text(), schema.dateModified ?? '', path)
  const images = sitemap(entry)
    .find('image\\:image > image\\:loc')
    .toArray()
    .map((el) => sitemap(el).text())
  const expected = [
    ...values($, 'link[rel=preload][as=image]'),
    ...values($, 'article img[src^="/assets/"][alt]:not([alt=""])', 'src'),
  ]
  assert.deepEqual(
    images,
    [...new Set(expected.map((src) => origin + src))],
    'Sitemap images on ' + path,
  )
  const card = $('meta[property="og:image"]').attr('content')
  assert.deepEqual(schema.image, images.length ? images : card, path)
}

// A sitemap must never be the only route to a page. Follow static links from home.
const reachable = new Set(['/'])
for (const path of reachable) {
  for (const href of values(page(path), 'a[href]')) {
    const url = new URL(href, origin + path)
    if (url.origin === origin && pages.has(url.pathname)) reachable.add(url.pathname)
  }
}
assert.deepEqual(sorted(reachable), sorted(publicPaths), 'Pages reachable without JavaScript')
const revision = read('/design/revision.txt').trim()
const versions = Object.fromEntries(
  sorted(publicPaths).map((path) => {
    const $ = page(path)
    // Ignore the shared masthead and footer. Include search metadata and all page content.
    const content = JSON.stringify(schemaOf($)) + $('main').html()
    return [path, fingerprint(content, path.startsWith('/design/') ? revision : undefined)]
  }),
)
writeFileSync('dist/page-versions.json', JSON.stringify(versions) + '\n')

const members = ($) => values($, '.post-row h2 a')
const posts = members(page('/blog/'))
assert.deepEqual(sorted(posts), sorted(index.filter((i) => i.section === 'Blog').map((i) => i.url)))
const dated = (path) => Date.parse(page(path)('article time').first().attr('datetime'))
const docs = index
  .filter((i) => i.section === 'Documentation')
  .map((i) => i.url)
  .sort((a, b) => dated(b) - dated(a) || b.localeCompare(a))
feeds.set('/feed.xml', posts)
feeds.set('/rss.xml', posts)
feeds.set('/docs/feed.xml', docs)
for (const [i, url] of posts.entries())
  if (i) assert(dated(posts[i - 1]) >= dated(url), 'Blog order')
for (const dir of ['tags', 'topics']) {
  const root = '/blog/' + dir + '/'
  const names = (url) =>
    dir === 'tags' ? (byURL.get(url).tags ?? []) : [byURL.get(url).topic].filter(Boolean)
  const all = [...new Set(posts.flatMap(names))].sort((a, b) => a.localeCompare(b, 'en'))
  const $ = page(root)
  const routes = new Map()
  for (const a of $('.archive-index a')) {
    const name = $(a).find('span').text()
    const url = $(a).attr('href')
    assert(url.startsWith(root), url)
    routes.set(name, url)
    const group = posts.filter((path) => names(path).includes(name))
    assert.equal(
      $(a).find('small').text().trim(),
      group.length + (group.length === 1 ? ' post' : ' posts'),
      url,
    )
    const archive = page(url)
    assert.deepEqual(members(archive), group, url)
    const links = [url + 'feed.xml', url + 'rss.xml']
    assert.deepEqual(values(archive, '.feed-links a'), links, url)
    assert.deepEqual(
      values(archive, 'link[rel=alternate]').slice(0, 2),
      links.map((p) => origin + p),
      url,
    )
    for (const link of links) feeds.set(link, group)
  }
  assert.deepEqual([...routes.keys()], all, root)
  if (all.length) assert(values(page('/blog/'), 'nav a').includes(root), root)
  for (const path of posts)
    assert.deepEqual(
      values(page(path), dir === 'tags' ? 'a[rel=tag]' : 'a.topic'),
      names(path).map((k) => routes.get(k)),
      path,
    )
}
assert.deepEqual(
  sorted(values(page('/feeds/'), '.feed-links a')),
  sorted(feeds.keys()),
  'Subscription directory',
)
for (const [path, entries] of feeds) {
  inventory.add(path)
  const $ = xml(path)
  const rss = path.endsWith('/rss.xml')
  const self = $('link[rel=self],atom\\:link[rel=self]')
  assert.equal(self.attr('href'), origin + path, path)
  assert.equal(self.attr('type'), rss ? 'application/rss+xml' : 'application/atom+xml', path)
  if (!rss) assert.equal($('feed > id').text(), feedId(path, origin), path)
  if (path.startsWith('/blog/')) {
    const home = path.slice(0, path.lastIndexOf('/') + 1)
    assert.equal(
      rss ? $('channel > link').text() : $('feed > link[rel=alternate]').attr('href'),
      origin + home,
      path,
    )
    assert($('channel > title,feed > title').text().includes(page(home)('h1').text()), path)
  }
  const items = $(rss ? 'item' : 'entry').toArray()
  assert.equal(items.length, Math.min(entries.length, 10), path)
  for (const [i, item] of items.entries()) {
    const e = $(item),
      url = entries[i]
    assert.equal(rss ? e.find('link').text() : e.find('link').attr('href'), origin + url, path)
    assert.equal(e.find(rss ? 'guid' : 'id').text(), feedId(url, origin, rss), path)
    assert.equal(
      e.find(rss ? 'dc\\:creator' : 'author > name').text(),
      page(url)('meta[name=author]').attr('content'),
      'Feed byline for ' + url + ' in ' + path,
    )
    assert.deepEqual(
      e
        .find('category')
        .toArray()
        .map((c) => $(c).attr('term') ?? $(c).text()),
      byURL.get(url).tags ?? [],
      path,
    )
    if (rss) assert(e.find('description').text().trim(), path)
    else {
      const body = e.find('content[type=html]').text().trim()
      assert(
        body && body === page(url)('article .prose').html().trim(),
        'Full article mismatch for ' + url + ' in ' + path,
      )
    }
  }
}

inventory.add('/docs/revision.txt')
const { verbs, controls } = checkMonitorManual(
  pages,
  docs,
  process.env.MD_CORE,
  read('/docs/revision.txt'),
)
const manifest = 'scripts/urls.txt'
const historical = readFileSync(manifest, 'utf8').trim().split('\n')
for (const url of historical) checkLink('/', url)
const lines = (items) => sorted(items).join('\n') + '\n'
const design = [...inventory].filter((p) => p.startsWith('/design/'))
assert.equal(read('/design/urls.txt'), lines(design), 'Design inventory')
// The hourly import can publish new anchors between Website commits.
// Carry those URLs forward too, even when an old anchor is now an alias.
const designManifest = 'scripts/design-urls.txt'
const previous = new Set(design)
for (const source of [designManifest, process.env.PUBLISHED_DESIGN_URLS].filter(Boolean)) {
  for (const url of readFileSync(source, 'utf8').trim().split('\n')) {
    assert(url.startsWith('/design/'), 'Unexpected Design URL ' + url)
    checkLink('/', url)
    previous.add(url)
  }
}
const retained = lines(previous)
if (retained !== readFileSync(designManifest, 'utf8')) writeFileSync(designManifest, retained)
if (retained !== read('/design/urls.txt')) writeFileSync('dist/design/urls.txt', retained)
const local = [...inventory].filter((p) => !/^\/design\/(specs|adr)\//.test(p))
const updated = lines(new Set([...historical, ...local]))
if (updated !== readFileSync(manifest, 'utf8')) writeFileSync(manifest, updated)
if (process.argv.includes('--cards')) await renderCards(cards, new URL(origin).hostname)
console.log(
  'Checked ' +
    pages.size +
    ' pages, ' +
    index.length +
    ' search entries, ' +
    feeds.size +
    ' feeds, sitemap and ' +
    verbs +
    ' monitor commands, ' +
    controls +
    ' host controls.',
)
