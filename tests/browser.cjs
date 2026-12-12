const { chromium } = require('playwright-core')
const { strict: assert } = require('node:assert')
const { createServer } = require('node:http')
const { once } = require('node:events')
const { join } = require('node:path')
const { mkdirSync } = require('node:fs')
const serveStatic = require('serve-static')

const screens = process.env.CAPTURE_DIR
const target = process.env.SITE_URL
const article = '/2024/10/19/摄影知识汇总/'
const getPath = page => decodeURI(new URL(page.url()).pathname)
const position = page => page.evaluate(() => {
  const rect = document.getElementById('article-container').getBoundingClientRect()
  return Math.round((98 - rect.top) * 100 / rect.height)
})

async function run(browser, origin, width) {
  const phone = width < 600
  const page = await browser.newPage({
    viewport: { width, height: phone ? 844 : 976 },
    locale: 'zh-CN', hasTouch: phone,
    reducedMotion: phone ? 'reduce' : 'no-preference'
  })
  page.setDefaultTimeout(target ? 22000 : 9000)
  const errors = []
  const missing = new Set()
  page.on('pageerror', error => errors.push(getPath(page) + ' ' + String(error.stack || error.message).slice(0, 400)))
  page.on('response', response => {
    if (response.status() >= 400 && new URL(response.url()).origin === origin) missing.add(decodeURI(response.url()))
  })
  // Exercise graceful degradation in an isolated build. For a live check use
  // browser defaults including ordinary certificate and origin verification.
  if (!target) await page.route('**/*', route => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort())
  const visit = async path => {
    const response = await page.goto(origin + path, { waitUntil: 'domcontentloaded' })
    assert.equal(response.status(), 200, path)
    assert.equal(getPath(page), path.split(/[?#]/)[0])
  }
  const snapshot = async (name, force = false) => {
    if (!screens || (!force && process.env.SKIP_SHOTS)) return
    mkdirSync(screens, { recursive: true })
    await page.waitForTimeout(460)
    await page.screenshot({ path: join(screens, name + '-' + width + '.png') })
  }
  const safeWidth = async () => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), page.url())
    const navLink = page.locator('.version-link')
    await navLink.waitFor({ state: 'visible' })
    const rect = await navLink.boundingBox()
    assert.ok(rect.x >= 0 && rect.x + rect.width <= width + 1, 'Version link must remain reachable')
  }
  const click = async selector => page.locator(selector).first().click()
  const isVisible = async selector => page.locator(selector).first().isVisible()
  try {
    await visit('/')
    await safeWidth()
    assert.equal(await isVisible('.ae-bookmark'), false, 'A new reader has no fake progress')
    await snapshot('home')
    const motto = page.locator('.ae-brief-lines a:visible')
    const first = await motto.innerText()
    await click('[data-brief-next]')
    assert.notEqual(await motto.innerText(), first)
    for (let i = 1; i < await page.locator('.ae-brief-lines a').count(); i++) await click('[data-brief-next]')
    assert.equal(await motto.innerText(), first)
    const previous = await page.locator('.ae-slide:visible h2').innerText()
    await click('[data-step="1"]')
    assert.notEqual(await page.locator('.ae-slide:visible h2').innerText(), previous)
    await click('[data-step="-1"]')
    assert.equal(await page.locator('.ae-slide:visible h2').innerText(), previous)
    await click('#appearance-toggle')
    await page.waitForSelector('html[data-theme="dark"]')
    await snapshot('dark')
    await click('#appearance-toggle')
    await page.waitForSelector('html[data-theme="light"]')
    if (phone) {
      await click('#toggle-menu')
      await page.waitForSelector('#sidebar-menus.open')
      await page.locator('#menu-mask').click({ position: { x: 15, y: 180 } })
      await page.waitForSelector('#sidebar-menus.open', { state: 'hidden' })
    }

    await click('.ae-open-gallery')
    await page.waitForSelector('#ae-gallery[open]')
    await page.waitForFunction(() => document.querySelector('.ae-negative img')?.naturalWidth > 0)
    await snapshot('gallery')
    const initial = await page.locator('.ae-frame-title').innerText()
    await page.keyboard.press('ArrowRight')
    assert.notEqual(await page.locator('.ae-frame-title').innerText(), initial)
    await click('[data-year="2023"]')
    assert.equal(await page.locator('.ae-yearbook').getAttribute('href'), '/2023Yearbook/')
    await click('[data-frame="0"]')
    assert.equal(await page.locator('.ae-frame-title').innerText(), initial)
    await page.keyboard.press('Escape')
    assert.equal(await isVisible('#ae-gallery'), false)

    // Exercise normal PJAX navigation before opening either search flow.
    await click('.ae-brief-lines a:visible')
    await page.waitForSelector('#post #article-container')
    assert.equal(getPath(page), article)
    await safeWidth()
    await snapshot('article')
    await page.evaluate(() => {
      const rect = document.getElementById('article-container').getBoundingClientRect()
      window.scrollBy({ top: rect.top + rect.height * .42 - 98, behavior: 'instant' })
    })
    await page.waitForFunction(() => localStorage.getItem('auroraeve:last-read') !== null)
    const percent = await position(page)
    assert.ok(Math.abs(percent - 42) <= 2, 'Scrolled to ' + percent)
    await click('#site-name')
    await page.waitForSelector('.ae-bookmark:not([hidden])')
    assert.equal(await page.locator('.ae-bookmark output').innerText(), percent + '%')
    await snapshot('resume')
    await click('.ae-bookmark a')
    await page.waitForSelector('#post #article-container')
    await page.waitForFunction(() => scrollY > innerHeight)
    await page.waitForTimeout(350)
    const restored = await position(page)
    assert.ok(Math.abs(restored - percent) <= 3, 'Read position was ' + percent + ', restored ' + restored)
    await click('#site-name')
    await click('.ae-bookmark button')
    await page.reload({ waitUntil: 'domcontentloaded' })
    assert.equal(await isVisible('.ae-bookmark'), false)
    assert.equal(await page.evaluate(() => localStorage.getItem('auroraeve:last-read')), null)
    await safeWidth()

    if (phone) await click('#search-button button')
    else await page.keyboard.press('/')
    await page.waitForSelector('#local-search-results a')
    const input = page.locator('#local-search-input input')
    for (const text of ['[', 'a+b', '.*', '<b>测试</b>']) {
      await input.fill(text)
      assert.equal(await page.locator('#local-search-results b').count(), 0)
    }
    await input.fill('摄影')
    assert.ok(await page.locator('#local-search-results a').count() > 1)
    await snapshot('search')
    await input.fill('塞尔达')
    await page.waitForSelector('#time-key:visible')
    await snapshot('secret')
    if (phone) await input.press('Enter')
    else await click('#time-key')
    await page.waitForSelector('#time-search:visible')
    await snapshot('1998')
    await page.keyboard.press('Escape')
    assert.ok(await isVisible('#time-key'))
    await input.fill('The Legend of Zelda')
    await click('#time-key')
    await page.waitForSelector('#time-search:visible')
    const retro = page.locator('#time-search input')
    await retro.fill('摄影')
    await retro.press('Enter')
    const desired = decodeURI(await page.locator('#retro-results a').first().getAttribute('href'))
    assert.ok(desired.startsWith('/classic/'))
    await click('#retro-results a')
    await page.waitForURL(url => decodeURI(url.pathname) === desired, { waitUntil: 'domcontentloaded' })
    await safeWidth()
    assert.equal(decodeURI(await page.locator('.version-link').getAttribute('href')), desired.slice(8))
    await click('.version-link')
    await page.waitForURL(url => decodeURI(url.pathname) === desired.slice(8), { waitUntil: 'domcontentloaded' })
    assert.equal(getPath(page), desired.slice(8))
    await page.waitForSelector('#article-container')
    await visit('/?from=test#recent-posts')
    await click('.version-link')
    await page.waitForURL('**/classic/?from=test#recent-posts', { waitUntil: 'domcontentloaded' })
    await safeWidth()
    await visit('/classic/')
    await page.waitForSelector('#loading-box:not(.loaded)', { state: 'hidden' })
    await snapshot('classic')
    await click('#search-button .search')
    await input.fill('[')
    await input.fill('摄影')
    await page.waitForSelector('#local-search-results a.search-result-title')
    const oldPath = decodeURI(await page.locator('#local-search-results a').first().getAttribute('href'))
    assert.ok(oldPath.startsWith('/classic/'))
    await page.keyboard.press('Escape')
    await click('.version-link')
    await page.waitForURL(origin + '/', { waitUntil: 'domcontentloaded' })
    assert.equal(getPath(page), '/')
    assert.deepEqual([...missing], [])
    assert.deepEqual(errors, [])
    console.log(width + 'px  OK  navigation, gallery, resume and clear, search, time travel, Blog3 and return')
  } catch (e) {
    await snapshot('error', true).catch(() => {})
    console.error(width, getPath(page), 'page errors', errors.slice(0, 5), 'HTTP errors', [...missing].slice(0, 6))
    throw e
  } finally {
    await page.close()
  }
}

async function verify() {
  const serve = serveStatic(join(__dirname, '../public'))
  const server = createServer((req, res) => serve(req, res, () => { res.writeHead(404).end() }))
  let browser
  try {
    if (!target) {
      server.listen(0, '127.0.0.1')
      await once(server, 'listening')
    }
    const origin = target ? new URL(target).origin : 'http://127.0.0.1:' + server.address().port
    const channel = process.env.BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : 'chrome')
    browser = await chromium.launch({ channel, headless: true })
    for (const width of [1440, 390]) await run(browser, origin, width)
  } finally {
    await browser?.close()
    if (server.listening) server.close()
  }
}
verify().catch(err => { console.error(err); process.exitCode = 1 })
