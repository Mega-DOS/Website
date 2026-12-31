// Exercise browser behavior against the same static files that Pages receives.
// Mega-DOS contributors and OpenAI Codex.
import assert from 'node:assert/strict'
import { preview } from 'astro'
import { chromium } from 'playwright-core'

const server = await preview({ server: { host: '127.0.0.1', port: 4327 } })
const baseURL = 'http://127.0.0.1:' + server.port
let browser
try {
  browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ baseURL })
  page.setDefaultTimeout(5500)
  const errors = []
  const searches = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.origin !== baseURL) errors.push('Off-site request to ' + url.origin)
    if (['fetch', 'xhr', 'ping'].includes(request.resourceType()))
      searches.push([request.method(), url.pathname + url.search])
  })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (response) => {
    if (!response.ok() && response.status() >= 400) errors.push(response.url())
  })
  for (const path of [
    '/',
    '/blog/',
    '/blog/but-why-tho/',
    '/blog/the-program-returned-29/',
    '/blog/i-broke-copy/',
    '/blog/i-deleted-the-compiler/',
    '/blog/two-files-one-program/',
    '/blog/topics/field-notes/',
    '/blog/topics/',
    '/blog/topics/stage-0/',
    '/blog/tags/',
    '/feeds/',
    '/security/',
    '/docs/',
    '/docs/quick-start/',
    '/docs/vision/',
    '/architecture/',
    '/architecture/machine/',
    '/architecture/names/',
    '/architecture/storage/',
    '/docs/display/',
    '/docs/arm-checkpoint/',
    '/docs/stage-0/',
    '/docs/inspect-the-boot-image/',
    '/docs/compare-ovmf/',
    '/docs/reclaimed-ram/',
    '/docs/copy-and-count/',
    '/docs/native-copy/',
    '/docs/native-compiler/',
    '/docs/commands/',
    '/docs/host-controls/',
    '/design/',
    '/design/specs/01/',
  ]) {
    await page.goto(path)
    await page.evaluate(() => document.fonts.ready)
    for (const width of [320, 390, 768, 862, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      const issues = await page.evaluate(() => {
        const problems = []
        if (document.documentElement.scrollWidth > innerWidth) problems.push('horizontal overflow')
        for (const a of document.querySelectorAll(
          'a.topic,.tags a,.archive-index a,.feed-links a',
        )) {
          a.scrollIntoView({ block: 'center' })
          const r = a.getBoundingClientRect()
          if (a.matches('a.topic') && r.right < a.parentElement.getBoundingClientRect().right - 1) {
            const text = document.createRange()
            text.selectNodeContents(a)
            // A single glyph box can be taller than the line height on Linux.
            const lines = new Set(
              [...text.getClientRects()]
                .filter((box) => box.width)
                .map((box) => Math.round(box.top)),
            )
            if (lines.size > 1) problems.push('Wrapped topic ' + a.textContent.trim())
          }
          if (!a.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)))
            problems.push(a.href)
        }
        return problems
      })
      assert.deepEqual(issues, [], path + ' at ' + width + ': ' + issues.join(', '))
    }
  }
  assert.deepEqual(searches, [], 'Search waits until the dialog opens')
  await page.keyboard.press('/')
  const box = page.getByRole('searchbox')
  await box.fill('#personal computing')
  await page.locator('dialog a[href="/blog/but-why-tho/"]').click()
  await page.waitForURL('**/blog/but-why-tho/')
  assert(await page.locator('.post-hero').evaluate((img) => img.complete && img.naturalWidth > 0))
  await page.keyboard.press('/')
  await box.fill('monitor commands')
  await box.press('Enter')
  await page.waitForURL('**/docs/commands/')
  assert.deepEqual(
    searches,
    [
      ['GET', '/search.json'],
      ['GET', '/search.json'],
    ],
    'Search terms stay in the browser',
  )
  assert.deepEqual(await page.context().cookies(), [], 'No visitor cookies')
  const plain = await browser.newPage({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  })
  const imageSizes = () =>
    plain
      .locator('.prose img')
      .evaluateAll((images) => images.map((img) => [img.naturalWidth, img.naturalHeight]))
  await plain.goto('/docs/compare-ovmf/')
  assert.deepEqual(await imageSizes(), [
    [1280, 800],
    [800, 600],
  ])
  await plain.locator('a[href="/docs/commands/#status"]').first().click()
  await plain.waitForURL('**/docs/commands/#status')
  await plain.goto('/blog/')
  await plain.locator('a.topic[href="/blog/topics/the-meta/"]').first().click()
  await plain.waitForURL('**/blog/topics/the-meta/')
  await plain.locator('a[href="/blog/tags/self-hosting/"]').first().click()
  await plain.waitForURL('**/blog/tags/self-hosting/')
  await plain.locator('.feed-links a').first().press('Enter')
  await plain.waitForURL('**/blog/tags/self-hosting/feed.xml')
  await plain.goto('/')
  await plain.locator('a[href="/docs/native-copy/"]').click()
  await plain.waitForURL('**/docs/native-copy/')
  await plain.goto('/blog/i-broke-copy/')
  assert(await plain.locator('.prose img').evaluate((img) => img.complete && img.naturalWidth > 0))
  await plain.locator('.prose a[href="/docs/native-copy/"]').click()
  await plain.waitForURL('**/docs/native-copy/')
  await plain.goto('/blog/topics/field-notes/')
  await plain.locator('a[href="/blog/i-deleted-the-compiler/"]').first().click()
  await plain.waitForURL('**/blog/i-deleted-the-compiler/')
  assert.deepEqual(await imageSizes(), [
    [1280, 800],
    [1280, 800],
  ])
  await plain.locator('.prose a[href$="/signed.png"]').click()
  assert.equal(await plain.locator('img').evaluate((img) => img.naturalWidth), 1280)
  await plain.goBack()
  await plain.locator('.prose a[href="/docs/native-compiler/"]').click()
  await plain.waitForURL('**/docs/native-compiler/')
  await plain.locator('.prose a[href="/docs/stage-0/#self-hosting"]').click()
  await plain.waitForURL('**/docs/stage-0/#self-hosting')
  await plain.locator('footer a[href="/security/"]').click()
  await plain.waitForURL('**/security/')
  assert.equal(await plain.locator('main a[href$="/security/advisories/new"]').count(), 4)
  assert((await plain.locator('main').innerText()).includes('the support guide'))

  // The illustrated guide should work from the keyboard with scripting disabled.
  await plain.goto('/')
  await plain.locator('nav[aria-label="Main"] a[href="/architecture/"]').click()
  await plain.getByRole('link', { name: 'Start reading' }).click()
  await plain.waitForURL('**/architecture/machine/')
  const session = plain.locator('.session')
  const screen = session.locator('.screen')
  const draft = await screen.innerText()
  assert.match(draft, /Handle indexed col/)
  await session.locator('input:checked').press('ArrowRight')
  assert.match(await screen.innerText(), /info BUILD:/)
  await session.locator('summary').press('Enter')
  assert.match(await screen.innerText(), /Cleanup complete/)
  await session.locator('input:checked').press('ArrowLeft')
  assert.equal(await screen.innerText(), draft)
  assert.match(await session.locator('.status').innerText(), /Job 7 canceled/)

  const result = (figure) => plain.locator(figure + ' .result > :visible')
  await plain.locator('input[value="read"]').press('ArrowRight')
  assert.equal(await result('.machine').getAttribute('class'), 'cancel')
  await plain.locator('input[value="cancel"]').press('ArrowRight')
  assert.equal(await result('.machine').getAttribute('class'), 'shell')

  await plain.locator('a.next').click()
  await plain.waitForURL('**/architecture/names/')
  assert.deepEqual(await plain.locator('.names tbody tr').allInnerTexts(), [
    'DOS shell\tPaint\t3',
    'Editor\tCounter\t8',
    'Compiler\tCounter\t7 · pinned',
  ])
  const line = plain.locator('.source > .code-line code:visible')
  assert.equal(await line.innerText(), 'colors += is_nwe(pixel[i]);')
  await plain.locator('.compare summary').press('Enter')
  assert.equal(await plain.locator('.compare code').innerText(), 'colors += is_new(pixel[i]);')
  await plain.locator('input[value="editor"]').check()
  assert.equal(await line.innerText(), 'colors += is_new(pixel[i]);')
  await plain.locator('input[value="shell"]').check()
  assert.equal(await line.innerText(), 'set_palette(image);')
  await plain.locator('input[name="switch"]').uncheck()
  assert.equal(await line.innerText(), 'colors += is_new(pixel[i]);')
  await plain.locator('input[value="compiler"]').check()
  assert.equal(await line.innerText(), 'colors += is_nwe(pixel[i]);')
  await plain.locator('input[name="pin"]').uncheck()
  assert(await plain.locator('.compare').isHidden())
  assert.equal(await line.innerText(), 'colors += is_new(pixel[i]);')
  await plain.locator('input[name="save"]').uncheck()
  assert.equal(await line.innerText(), 'colors += is_nwe(pixel[i]);')
  await plain.locator('.prose details summary').first().click()
  assert(await plain.locator('.prose details[open] p').isVisible())

  await plain.locator('a.next').click()
  await plain.waitForURL('**/architecture/storage/')
  for (const [point, pair, status] of [
    ['save', 'System A + State 7', 'A/7 is still running.'],
    ['trial', 'System B + State 8', 'B/8 fails before confirmation.'],
    ['back', 'System A + State 7', 'A/7 returns.'],
  ]) {
    await plain.locator('input[value="' + point + '"]').check()
    assert.equal(await plain.locator('.pair p:has(b):visible').innerText(), pair)
    assert.equal(await result('.disk').locator('strong').innerText(), status)
    assert.equal(await plain.locator('.picture b').innerText(), 'Sunset · 4:05')
  }
  await plain.locator('input[name="move"]').check()
  assert.match(await result('.trees').innerText(), /USER:Scratch\/COLORS\.OBJ/)
  await plain.locator('input[name="clone"]').check()
  await plain.locator('input[value="history"]').check()
  assert.match(await result('.trees').innerText(), /Trial starts at Sunset/)
  await plain.locator('input[value="parents"]').check()
  assert.match(await result('.trees').innerText(), /Trial inherits from Experiments/)
  assert.deepEqual(errors, [])
  console.log('Layouts, archive, feeds, hero, keyboard search and architecture diagrams passed.')
} finally {
  await browser?.close()
  await server.stop()
}
