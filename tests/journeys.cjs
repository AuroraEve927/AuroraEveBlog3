// Exercise real controls. Only read the selected origin and never post comments,
// launch third-party apps, write to the system clipboard or play music.
const { launch, engine } = require('./engine.cjs')
const { createServer } = require('node:http')
const { once } = require('node:events')
const { join } = require('node:path')
const { readFileSync, mkdirSync } = require('node:fs')
const assert = require('node:assert/strict')
const serve = require('serve-static')(join(__dirname, '../public'))
const target = process.env.SITE_URL
const screens = process.env.CAPTURE_DIR
const cartoon = '/2024/06/01/六一特辑-快来回顾一下昔日看过的动画片吧/'
const guide = '/2025/04/08/个人网站-博客搭建教程/'
const wisdom = '/2024/04/08/智慧的学问/'
const viewportPath = page => decodeURI(new URL(page.url()).pathname)

async function journey(browser, origin, width) {
  const touch = width < 940
  const page = await browser.newPage({
    viewport: { width, height: touch ? 844 : 960 }, deviceScaleFactor: 1,
    locale: 'zh-CN', timezoneId: 'Asia/Shanghai', serviceWorkers: 'block',
    hasTouch: touch, isMobile: touch && engine !== 'firefox', reducedMotion: touch ? 'reduce' : 'no-preference'
  })
  const errors = [], bad = [], requested = []
  page.setDefaultTimeout(target ? 16000 : 10000)
  await page.route('**/*', route => {
    const request = route.request(), url = new URL(request.url())
    if (url.origin !== origin || !['GET','HEAD'].includes(request.method())) return route.abort()
    requested.push(url.pathname)
    return route.continue()
  })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.copiedText = text } } })
  })
  page.on('pageerror', e => errors.push([viewportPath(page),e.message]))
  page.on('response', response => {
    const u = new URL(response.url())
    if (response.status() >= 400 && u.origin === origin && u.pathname !== '/missing-blog4-test/') bad.push(u.pathname)
  })
  const at = selector => page.locator(selector).first()
  const shown = selector => page.waitForSelector(selector, {state:'visible'})
  const click = async selector => touch ? at(selector).tap() : at(selector).click()
  const stay = async path => {
    await page.waitForURL(u=>decodeURI(u.pathname)===path, {waitUntil:'domcontentloaded'})
    await page.waitForFunction(p=>decodeURI(new URL(document.querySelector('link[rel=canonical]').href).pathname)===p, path)
    const info = await page.evaluate(()=>({
      overflow:document.documentElement.scrollWidth-innerWidth,
      schema:JSON.parse(document.getElementById('page-schema').textContent).url,
      og:document.querySelector('meta[property="og:url"]').content,
      canon:document.querySelector('link[rel="canonical"]').href
    }))
    assert.equal(info.og,info.canon,path)
    assert.equal(info.schema,info.canon,path)
    assert.ok(info.overflow<=1,path+' overflow '+info.overflow)
  }
  const visit = async url => {
    const res = await page.goto(origin+url, {waitUntil:'domcontentloaded'})
    assert.equal(res.status(),200,url)
    await stay(url.split(/[?#]/)[0])
  }
  const checkTopicFocus = async rail => {
    const links = page.locator(rail + ' a')
    const count = await links.count()
    assert.ok(count > 2, rail)
    await links.nth(1).focus()
    await page.keyboard.press('Shift+Tab')
    for (let i = 0; i < count; i++) {
      if (i) await page.keyboard.press('Tab')
      await page.waitForFunction(({rail, i}) => {
        const container = document.querySelector(rail)
        const link = container.querySelectorAll('a')[i]
        const area = container.getBoundingClientRect()
        const item = link.getBoundingClientRect()
        return document.activeElement === link && item.left >= area.left - 1 && item.right <= area.right + 1
      }, {rail, i})
    }
  }
  const checkDirectoryWidth = async selector => {
    const count = await page.locator(selector).count()
    assert.ok(count >= 3)
    const gaps = await page.locator(selector).evaluateAll(items => items.map(node => {
      const area = node.parentElement.getBoundingClientRect()
      const item = node.getBoundingClientRect()
      return Math.abs(area.width - item.width)
    }))
    assert.ok(gaps.every(value => value < 2),'Directory clipped below heading at ' + page.url())
  }
  const swipeBothWays = async (surface, indicator, attr) => {
    if (!touch || engine !== 'chromium') return
    const cdp = await page.context().newCDPSession(page)
    const read = () => attr ? at(indicator).getAttribute(attr) : at(indicator).innerText()
    const initial = await read()
    const url = page.url()
    await at(surface).scrollIntoViewIfNeeded()
    try {
      for (const left of [true, false]) {
        const rect = await at(surface).boundingBox()
        const y = rect.y + rect.height / 2
        const points = frac => [{ x: rect.x + rect.width * (left ? 1-frac : frac), y }]
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(.16) })
        for (let step=2; step<=8; step++) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(step/10) })
          await page.waitForTimeout(25)
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        // Wait for the native fling to settle before the next tap.
        await page.waitForTimeout(650)
        assert.equal(page.url(), url, surface + ' swipe navigated away')
        assert.equal((await read()) === initial, !left, surface + ' selection after swipe')
      }
    } finally { await cdp.detach() }
  }
  const snap = async (label,required=false) => {
    if (!screens || (!required && process.env.SKIP_SHOTS)) return
    mkdirSync(screens,{recursive:true})
    await page.waitForTimeout(260)
    await page.screenshot({path:join(screens,label+'-'+width+'.png')})
  }
  const focus = async selector => page.waitForFunction(s=>document.activeElement.matches(s),selector)
  try {
    await visit('/')
    if (touch) {
      await at('#toggle-menu').press('Enter')
      await focus('#close-menu')
      await page.keyboard.press('Shift+Tab')
      assert.ok(await page.evaluate(()=>!!document.activeElement.closest('#sidebar-menus')))
      await page.keyboard.press('Tab')
      await focus('#close-menu')
      await page.keyboard.press('Escape')
      await focus('#toggle-menu')
      assert.equal(await at('#toggle-menu').getAttribute('aria-expanded'),'false')
    } else {
      await at('label[for="center-console"]').press('Enter')
      await focus('.ae-console-close')
      await page.keyboard.press('Escape')
      await focus('label[for="center-console"]')
    }

    await swipeBothWays('.ae-feature', '.ae-feature [data-slide][aria-pressed=true]', 'data-slide')
    const sample = await at('[data-sky-src]').getAttribute('data-sky-src')
    assert.ok(!requested.includes(sample))
    await click('.ae-light-sky')
    await shown('#ae-sky[open]')
    if (!touch) {
      await shown('.ae-sky-drawing')
      await page.waitForTimeout(1400)
      await snap('bike')
      await click('.ae-skip-sky')
    } else assert.equal(await page.locator('.ae-sky-drawing').count(),0)
    await page.waitForFunction(()=>document.querySelector('.ae-sky-image')?.naturalWidth>1)
    const first = await at('.ae-sky-title').innerText()
    await snap('sky')
    await swipeBothWays('.ae-sky-image', '.ae-sky-title')
    await page.keyboard.press('ArrowRight')
    assert.notEqual(await at('.ae-sky-title').innerText(),first)
    await click('[data-sky-action=back]')
    assert.equal(await at('.ae-sky-title').innerText(),first)
    await page.keyboard.press('Escape')
    await focus('.ae-light-sky')
    if (touch) {
      await click('.ae-open-gallery')
      await shown('#ae-gallery[open]')
      await swipeBothWays('.ae-negative', '.ae-frame-title')
      await page.keyboard.press('Escape')
      await focus('.ae-open-gallery')
    }

    await at('#toPageText').fill('2')
    await at('#toPageText').press('Enter')
    await stay('/page/2/')
    await checkTopicFocus('.ae-category-list')
    await click('#pagination .extend.prev')
    await stay('/')
    await visit('/archives/')
    await click('.ae-periods a[href="/archives/2024/"]')
    await stay('/archives/2024/')
    await click('.ae-months a[href="/archives/2024/05/"]')
    await stay('/archives/2024/05/')
    await click('#pagination a.extend.next')
    await stay('/archives/2024/05/page/2/')
    await visit('/categories/')
    await click('main a[href="/categories/哲学/教程/"]')
    await stay('/categories/哲学/教程/')
    assert.match(await at('#category h1').innerText(), /哲学.*教程/)
    await checkTopicFocus('.ae-topic-scroll')
    await at('#category-bar-next').press('Enter')
    await visit('/tags/')
    await click('main a[href="/tags/First/"]')
    await stay('/tags/First/')
    await checkTopicFocus('.ae-topic-scroll')
    assert.ok(await page.locator('.article-sort-item-title').count())

    await visit('/movies/')
    await checkDirectoryWidth('.ae-title-list')
    assert.equal(await at('.ae-film-picker output').innerText(),await page.locator('[data-entry]').count()+' 条记录')
    await at('#directory-input').fill('星际穿越')
    assert.equal(await page.locator('[data-entry]:visible').count(),1)
    await click('[data-clear]')
    await click('[data-filter="🎬-在看-NEXT"]')
    assert.equal(await page.locator('[data-entry]:visible').count(),6)
    await click('[data-clear]')
    await visit('/STARS/')
    await checkDirectoryWidth('.ae-directory-group .btn-center')
    await at('#directory-input').fill('Oxford')
    assert.equal(await page.locator('[data-entry]:visible').count(),2)
    await at('[data-category]').selectOption('英语学习')
    assert.equal(await page.locator('[data-entry]:visible').count(),1)
    await at('#directory-input').fill('___no_site_match___')
    await shown('.ae-no-hits')
    await click('[data-clear]')
    assert.ok(await page.locator('[data-entry]:visible').count()>=139)
    await visit('/about/')
    await click('.ae-profile-links a[href*="#更新记录"]')
    await stay('/oldabout/')
    await page.waitForFunction(()=>Math.abs(document.getElementById('更新记录').getBoundingClientRect().top-80)<35)
    assert.ok(await page.locator('#更新记录 + ul time[datetime="2026-12-12"]').count())
    await visit('/oldabout/oldindex.html')
    await click('.ae-links a[href="/oldabout/"]')
    await stay('/oldabout/')
    for (const route of ['/link/', '/fcircle/']) {
      await visit(route)
      const prev = await at('.ae-neighbor:visible').getAttribute('href')
      await click('.ae-visit .random-post-start')
      assert.notEqual(await at('.ae-neighbor:visible').getAttribute('href'),prev)
    }
    await visit('/comments/')
    await click('#form-wrap summary')
    assert.equal(await at('#form-wrap').getAttribute('open'),null)
    await click('#form-wrap summary')
    await click('[data-open-comment]')
    await shown('#post-comment button')
    await visit('/equipment/')
    await click('[data-copy-value]')
    assert.equal(await page.evaluate(()=>window.copiedText),await at('[data-copy-value]').getAttribute('data-copy-value'))
    await click('#equipment button.bber-reply')
    await shown('#post-comment button')
    await visit('/essay/')
    await click('button.bber-reply')
    await shown('#post-comment button')

    await visit('/album/')
    await click('.ae-light-sky')
    if(!touch) await click('[data-sky-action=skip]')
    await click('[data-sky-action=next]')
    const jump = await at('.ae-sky-year').getAttribute('href')
    await click('.ae-sky-year')
    await stay(jump.split('#')[0])
    await page.waitForFunction(hash=>{
      const b=document.querySelector(hash).getBoundingClientRect()
      return b.top>=0 && b.top<innerHeight
    },new URL(jump,origin).hash)
    for (const yr of [2022,2023,2024,2025]) {
      await visit('/album/')
      await at('#album a[href="/'+yr+'Yearbook/"]').press('Enter')
      await stay('/'+yr+'Yearbook/')
      await click('.ae-photo')
      await shown('.fancybox__container .ae-box-preview img')
      await page.keyboard.press('Escape')
      await page.waitForSelector('.fancybox__container',{state:'hidden'})
      await click('#album_detail a.banner-button')
      await stay('/album/')
    }
    for(const route of ['/dailyPhoto/','/wordScenery/']){
      await visit(route)
      assert.ok(await page.locator('.album-item').count()>0)
      await click('.album-reply')
      await shown('#post-comment button')
    }
    await visit(wisdom)
    await at('#ae-section-query').fill('数学史')
    await at('#ae-section-query').press('Enter')
    await page.waitForURL(u=>decodeURIComponent(u.hash)==='#数学史')
    await click('.ae-reading-paths a[href*="_24版"]')
    await stay('/2024/04/08/智慧的学问_24版/')
    await click('#post-share-url')
    assert.equal(await page.evaluate(()=>window.copiedText),page.url())
    await click('[data-qr-toggle]')
    await shown('.ae-qr-dialog[open] canvas:visible, .ae-qr-dialog[open] img:visible')
    await page.keyboard.press('Escape')
    await visit(guide)
    for (const n of [19,20,21,22,23]) {
      const block = page.locator('figure.highlight').nth(n-1)
      await block.locator('button.copy-button').click()
      const text = await block.locator('.code pre .line').allTextContents()
      assert.equal(await page.evaluate(()=>window.copiedText),text.join('\n'))
      assert.ok(text.join('').length && !text.join('').includes('复制编辑'))
      const wrap = block.locator('button.ae-wrap-code')
      const wrapped = width <= 640
      assert.equal(await wrap.getAttribute('aria-pressed'),String(wrapped))
      await wrap.click()
      assert.equal(await wrap.getAttribute('aria-pressed'),String(!wrapped))
      await wrap.click()
      assert.equal(await wrap.getAttribute('aria-pressed'),String(wrapped))
    }
    await visit(cartoon)
    for (const label of ['铁甲小宝','大耳朵图图','海绵宝宝']) {
      await at('#ae-section-query').fill(label)
      const id = await at('#ae-section-list a:visible').getAttribute('href')
      await at('#ae-section-query').press('Enter')
      await page.waitForTimeout(600)
      const y = await page.evaluate(id=>document.getElementById(id.slice(1)).getBoundingClientRect().top,id)
      assert.ok(y>=55&&y<114,label+' top '+y)
    }
    await visit('/2026/04/06/绍兴旅游攻略/')
    assert.equal(await page.locator('.table-wrap[tabindex="0"] caption').count(),2)
    await visit('/2024/05/26/如何入门哲学/')
    assert.equal(await at('math mi').textContent(),'π')
    await visit('/2025/04/24/紫金港三件套晚霞延时/')
    assert.ok(await at('iframe').getAttribute('title'))
    await visit('/music/?id=12597348540&server=netease')
    await page.waitForFunction(()=>document.querySelector('#music-status')?.textContent.includes('暂时不可用'))
    await click('#anMusicSwitching')
    await shown('#anMusic-page-meting .aplayer-list li')
    assert.ok(await page.evaluate(()=>[...document.querySelectorAll('audio')].every(x=>x.paused)))
    await click('#anMusicRefreshBtn')
    await page.waitForFunction(()=>document.querySelector('#music-status')?.textContent.includes('暂时不可用'))
    // No delayed callbacks may try to advance a player after it was destroyed.
    await page.waitForTimeout(2250)
    assert.ok((await at('#music-status').innerText()).includes('暂时不可用'))
    const missing = await page.goto(origin+'/missing-blog4-test/',{waitUntil:'domcontentloaded'})
    assert.equal(missing.status(),404)
    await click('.ae-search-404')
    await shown('#local-search-input input')
    await page.keyboard.press('Escape')
    await click('#error-wrap a[href="/"]')
    await stay('/')
    assert.deepEqual(bad,[])
    assert.deepEqual(errors,[])
    console.log(width+' OK  menu, sky, pagination, archives, topics, directories, all books, fallback, reading, music and 404')
  } catch (err) {
    console.error(width,viewportPath(page),errors,bad)
    await snap('journey-error',true).catch(()=>{})
    throw err
  } finally { await page.close() }
}

async function run() {
  const server=createServer((req,res)=>serve(req,res,()=>{
    res.writeHead(404,{'Content-Type':'text/html;charset=utf-8'})
    res.end(readFileSync(join(__dirname,'../public/404.html')))
  }))
  let browser
  try {
    if(!target){server.listen(0,'127.0.0.1');await once(server,'listening')}
    const origin=target ? new URL(target).origin : 'http://127.0.0.1:'+server.address().port
    browser=await launch()
    for(const w of [390,1440]) await journey(browser,origin,w)
  } finally {
    if(browser) await browser.close()
    if(server.listening) server.close()
  }
}
run().catch(err=>{console.error(err);process.exitCode=1})
