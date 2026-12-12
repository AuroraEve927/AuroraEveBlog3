const test = require('node:test')
const assert = require('node:assert/strict')
const { join } = require('node:path')
const { readFileSync, readdirSync } = require('node:fs')
const { brotliDecompressSync } = require('node:zlib')
const { createHash } = require('node:crypto')
const { load } = require('cheerio')

const dir = join(__dirname, '../public')
const read = name => readFileSync(join(dir, name), 'utf8')
const origin = 'https://blog.auroraeve.com'
const files = new Set(readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter(item => item.isFile())
  .map(item => join(item.parentPath, item.name).slice(dir.length + 1).replaceAll('\\', '/')))
const html = [...files].filter(file => file.endsWith('.html'))
const classic = html.filter(name => name.startsWith('classic/'))
const modern = html.filter(name => !name.startsWith('classic/'))
const { snapshot } = JSON.parse(brotliDecompressSync(readFileSync(join(__dirname, '../tools/blog3.json.br'))))
const articles = JSON.parse(read('journal-search.json'))
const pathOf = file => '/' + file.replace(/(^|\/)index\.html$/, '$1')
const exists = url => {
  const file = decodeURIComponent(url.pathname).slice(1)
  return files.has(file + (file.endsWith('/') || !file ? 'index.html' : '')) || files.has(file + '/index.html')
}

test('Blog3 snapshot retains every published page and article path', () => {
  const originals = Object.keys(snapshot).filter(name => name.endsWith('.html'))
  assert.equal(originals.length, 160)
  assert.equal(classic.length, originals.length)
  for (const path of originals) {
    assert.ok(files.has(path), 'Missing original permalink ' + path)
    assert.ok(files.has('classic/' + path), 'Missing classic page ' + path)
  }
  assert.ok(modern.includes('oldabout/oldindex.html'))
  assert.ok(modern.includes('2026/04/06/hello-world/index.html'))
  assert.ok(modern.includes('2026/04/06/绍兴旅游攻略/index.html'))
})

test('Links, styles, scripts, photos and version navigation resolve across the site', () => {
  const issues = new Map()
  for (const file of html) {
    const $ = load(read(file))
    const legacy = file.startsWith('classic/')
    const canonical = pathOf(legacy ? file.slice(8) : file)
    const alternate = legacy ? canonical : snapshot[file] ? '/classic' + canonical : '/classic/'
    assert.equal($('.version-link[data-version]').length, 1, file)
    assert.equal(decodeURI($('.version-link').attr('href')), alternate, file)
    assert.equal(decodeURI($('link[rel=canonical]').attr('href')), origin + canonical, file)
    if (legacy) assert.match($('meta[name=robots]').attr('content') || '', /noindex/)
    for (const node of $('a[href],img[src],img[data-lazy-src],img[data-photo],script[src],link[rel=stylesheet],source[src]').toArray()) {
      const ref = node.attribs['data-photo'] || node.attribs['data-lazy-src'] || node.attribs.href || node.attribs.src
      if (!ref || /^(?:#|javascript:|mailto:|data:|tel:|\/\/)/i.test(ref)) continue
      const url = new URL(ref, origin + '/' + file)
      if (url.hostname !== 'blog.auroraeve.com') continue
      if (!exists(url)) issues.set(decodeURI(url.pathname), file)
      if (legacy && node.name === 'a' && url.pathname.endsWith('/') &&
          !url.pathname.startsWith('/classic/') && !$(node).hasClass('version-link')) {
        issues.set('Unintended version change at ' + url.pathname, file)
      }
    }
  }
  assert.deepEqual(Object.fromEntries(issues), {})
})

test('Both search indexes cover all archived posts and serve working URLs', () => {
  const paths = new Set(articles.map(post => post.url))
  assert.ok(articles.length >= 68)
  assert.equal(paths.size, articles.length)
  for (const post of articles) {
    assert.ok(post.title && post.url && post.date)
    assert.ok(files.has(post.url.slice(1) + 'index.html'), post.url)
    assert.equal(post.archived, files.has('classic' + post.url + 'index.html'), post.url)
    assert.doesNotMatch(post.content, /<script\b/i)
  }
  const old = load(read('classic/search.xml'), { xml: true })
  assert.equal(old('entry').length, 68)
  for (const item of old('entry url').toArray()) {
    const url = decodeURI(old(item).text())
    assert.ok(url.startsWith('/classic/'), url)
    assert.ok(paths.has(url.slice(8)), url)
    assert.ok(exists(new URL(url, origin)), url)
  }
  for (const file of ['atom.xml', 'sitemap.xml', 'search.xml']) {
    assert.ok(files.has(file), file)
    assert.ok(!read(file).includes(origin + '/classic/'), 'Duplicate indexing in ' + file)
  }
})

test('Homepage ships real content and no demo state', () => {
  const home = read('index.html')
  const $ = load(home)
  assert.equal($('.ae-open-gallery').length, 1)
  assert.equal($('.ae-bookmark[hidden]').length, 1)
  assert.equal($('.ae-bookmark strong').text(), '')
  assert.equal($('[id^=busuanzi_value] .anzhiyu-icon-spinner').length, 0)
  assert.equal($('.ae-slide:not([hidden])').length, 1)
  assert.equal($('.ae-slide').length, $('.ae-feature-controls [data-slide]').length)
  assert.equal($('.ae-post').length, 10)
  assert.ok($('.ae-post img').toArray().every(node => node.attribs.src.startsWith('/images/home/')))
  assert.ok($('.ae-strip [data-frame]').length >= 12)
  for (const year of $('.ae-years button').toArray()) assert.ok(files.has($(year).text() + 'Yearbook/index.html'))
  assert.equal($('#time-key[hidden]').length, 1)
  assert.equal($('#time-search[hidden]').length, 1)
  assert.equal($('a[href="https://betablog.auroraeve.com/"]').length > 0, true)
  assert.doesNotMatch(home + read('js/reading-position.js'), /demo=|127\.0\.0\.1|\/proposal\/|loginToken=/)
  assert.match(read('vendor/Meting2.min.js'), /meting:error/)
})

test('Returning readers cannot reuse an outdated Blog3 script or stylesheet', () => {
  const $ = load(read('index.html'))
  const refs = $('script[src],link[rel=stylesheet]').toArray().map(node => node.attribs.src || node.attribs.href)
  for (const path of ['css/index.css', 'js/main.js', 'js/utils.js', 'js/search/local-search.js']) {
    const digest = createHash('sha256').update(readFileSync(join(dir, path))).digest('hex').slice(0, 12)
    assert.ok(refs.includes('/' + path + '?v=' + digest), path)
  }
})
