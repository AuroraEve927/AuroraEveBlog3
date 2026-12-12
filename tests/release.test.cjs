const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { join } = require('node:path')
const { load } = require('cheerio')
const { brotliDecompressSync } = require('node:zlib')
const media = require('../tools/media-map.json')

const read = name => fs.readFileSync(join(__dirname, '../public', name), 'utf8')
const site = 'https://blog.auroraeve.com'
const { snapshot } = JSON.parse(brotliDecompressSync(fs.readFileSync(join(__dirname, '../tools/blog3.json.br'))))
const originalFiles = Object.keys(snapshot).filter(file => file.endsWith('.html'))
const files = fs.readdirSync(join(__dirname, '../public'), { recursive: true })
  .map(file => file.replaceAll('\\', '/'))
  .filter(file => file.endsWith('.html') && !file.startsWith('classic/'))
const page = file => load(read(file))
const linkOf = file => '/' + file.replace(/(^|\/)index\.html$/, '$1')
const published = JSON.parse(read('journal-search.json'))
const list = read('sitemap.txt').trim().split(/\s+/).map(decodeURI)

test('Canonical pages, share URLs, structured data, images and local anchors agree', () => {
  const titles = new Set()
  const notes = new Set()
  const targets = new Map()
  const hashes = []
  for (const file of files) {
    const $ = page(file)
    const target = linkOf(file)
    const url = site + target
    const idList = $('[id]').toArray().map(el => el.attribs.id)
    assert.equal(idList.length, new Set(idList).size, 'Duplicate id in ' + file)
    targets.set(target,new Set(idList))
    for (const el of $('a[href]').get()) {
      const value = el.attribs.href
      const link = new URL(value, url)
      if (link.origin === site && link.hash.length > 1 && !link.hash.startsWith('#:~:')) {
        hashes.push([file, decodeURI(link.pathname), decodeURIComponent(link.hash.slice(1))])
      }
    }
    assert.equal($('h1').length, 1, file)
    assert.ok($('h1').text().trim(),file)
    assert.equal($('img:not([alt])').length, 0, file)
    assert.equal($('iframe:not([title])').length, 0, file)
    assert.equal(decodeURI($('meta[property="og:url"]').attr('content')),url,file)
    const title = $('title').text()
    assert.ok(!titles.has(title), 'Duplicate title ' + title)
    titles.add(title)
    const description = $('meta[name=description]').attr('content')
    assert.ok(description && !/@media|^album$|^STARS$|^movies$|<style/.test(description),file)
    assert.ok(!notes.has(description), 'Duplicate page description ' + file)
    notes.add(description)
    const schema = JSON.parse($('#page-schema').text())
    assert.equal(decodeURI(schema.url),url,file)
    assert.equal(schema.description,description,file)
    if (file === '404.html') assert.match($('meta[name=robots]').attr('content'), /noindex/)
    for (const el of $('#card-toc a.toc-link').get()) assert.equal($(el).closest('ol.toc').length,1,file)
  }
  for (const [file,target,id] of hashes) {
    if (targets.has(target)) assert.ok(targets.get(target).has(id), file + ' → ' + target + '#' + id)
  }
})

test('All articles are indexed and original sections and reading tools are preserved', () => {
  const articles = files.filter(name => /^20\d\d\/\d\d\/\d\d\//.test(name))
  const index = new Map(published.map(post => [post.url,post]))
  for (const file of articles) {
    const $ = page(file)
    const post = index.get(linkOf(file))
    assert.ok(post,file)
    assert.equal(post.date, file.slice(0,10).replaceAll('/','-'),file)
    const schema = JSON.parse($('#page-schema').text())
    assert.equal(schema['@type'],'BlogPosting')
    const date = new Date(schema.datePublished)
    assert.equal($('meta[property="article:author"]').attr('content'), schema.author.name, file)
    if (snapshot[file]) {
      const old = load(snapshot[file])
      const original = old('time.post-meta-date-created').first().attr('datetime')
      // Two filesystem timestamps were pinned to the same second in Blog4.
      if (original) assert.equal(Math.floor(date.getTime()/1000),Math.floor(Date.parse(original)/1000),file)
      const ids = new Set($('[id]').get().map(el => el.attribs.id))
      for (const heading of old('#article-container :header[id]').get()) {
        if (heading.attribs.id && old(heading).text().trim()) assert.ok(ids.has(heading.attribs.id),file+' #'+heading.attribs.id)
      }
      assert.equal($('figure.highlight').length,old('figure.highlight').length,file)
      assert.doesNotMatch(read('classic/'+file),/typora-user-images/i)
    }
    assert.equal($('#article-container h1').length,0)
    assert.equal($('.social-share [aria-label]').length, 5, file)
    assert.equal($('.share-button:not([aria-label])').length,0,file)
    assert.doesNotMatch($('#article-container').text(),/复制编辑|typora-user-images/,file)
    assert.doesNotMatch(read(file),/typora-user-images/i)
  }
  for (const f of ['search.xml','classic/search.xml','atom.xml']) assert.doesNotMatch(read(f),/typora-user-images/i)
  const feed = load(read('atom.xml'),{xml:true})
  assert.ok(feed('entry').length)
  const paths = new Set(published.map(post => post.url))
  for (const el of feed('entry').get()) {
    const url = decodeURI(new URL(feed(el).find('link').first().attr('href')).pathname)
    assert.ok(paths.has(url))
    const author = feed(el).find('author > name').text() || feed('feed > author > name').text()
    const post = page(url + 'index.html')
    assert.equal(author,JSON.parse(post('#page-schema').text()).author.name,url)
    assert.equal(author,post('.post-copyright__author_name').text(),url)
  }
})

test('Sitemap text and XML have the same canonical, public HTML destinations', () => {
  const xml = load(read('sitemap.xml'),{xml:true})
  assert.equal(list.length,new Set(list).size)
  assert.deepEqual(list,xml('loc').get().map(el=>decodeURI(xml(el).text())))
  for (const url of list) {
    assert.ok(url.startsWith(site+'/'))
    assert.doesNotMatch(url,/\/index\.html$|\.json$|\/classic\/|\/404\.html$/)
    assert.ok(fs.existsSync(join(__dirname,'../public',url.slice(site.length),url.endsWith('/')?'index.html':'')),url)
  }
  for (const post of published) assert.ok(list.includes(site+post.url),post.url)
  for (const name of ['album','movies','STARS','oldabout','link','archives','tags','categories','comments']) {
    assert.ok(list.includes(site+'/'+name+'/'),name)
  }
})

test('Every local derivative points to a real image, and yearbook links survive without JS', () => {
  for (const asset of Object.values(media)) {
    for (const name of [asset.preview,asset.large].filter(Boolean)) {
      assert.ok(asset.w>0 && asset.h>0)
      assert.equal(readBytes(name).subarray(8,12).toString(),'WEBP',name)
    }
  }
  const $ = page('album/index.html')
  for (const [year,minimum] of [[2022,50],[2023,59],[2024,53],[2025,20]]) {
    const path = year+'Yearbook/'
    assert.equal($('#album a[tabindex="0"][href="/'+path+'"]').length,1)
    const book = page(path+'index.html')
    const total = book('.album-item').length
    assert.ok(total>=minimum)
    assert.equal(book('.album-item button.album-reply').length,total)
    assert.equal(book('.album-item a.ae-photo, .album-item .ae-absent-photo').length,total)
    assert.equal(book('.album-item img:not([alt]),.album-item img:not([width]),.album-item img:not([height])').length,0)
  }
  for (const file of ['index.html','album/index.html']) {
    const dom = page(file)
    assert.equal(dom('.ae-light-sky').length,1)
    assert.equal(dom('#ae-sky .ae-sky-image[src]').length,0)
    const entries=dom('[data-sky-src]').get()
    assert.ok(entries.length>=6)
    for(const el of entries){
      assert.ok(readBytes(el.attribs['data-sky-src']).length>0)
      const [path,id] = el.attribs['data-sky-link'].split('#')
      assert.ok(page(path+'index.html')('#'+id).length,path+'#'+id)
    }
  }
  const special = page('2024/06/01/六一特辑-快来回顾一下昔日看过的动画片吧/index.html')
  assert.equal(special('#ae-section-list a').length,54)
  assert.equal(special('#article-container img[width][height][alt]').length,172)
  for (const img of special('#article-container img').get()) assert.ok(img.attribs.alt.includes('《'))
})

function readBytes(name) {
  assert.match(name,/^\/images\/[\w-]+\/[\w-]+\.webp$/)
  return fs.readFileSync(join(__dirname,'../public',name))
}

test('Public bundles keep every module and legacy URL, including on PJAX landings', () => {
  const bundles = {
    css: ['version', 'aurora', 'search', 'photo-journal', 'sky', 'reading-position', 'reader', 'collections'],
    js: ['version', 'aurora', 'photo-journal', 'sky', 'reading-position', 'collections', 'reading-tools']
  }
  const normalize = text => text.replaceAll('\r\n','\n').trim()
  for (const [ext,names] of Object.entries(bundles)) {
    const path = ext + '/blog4.' + ext
    const bundle = normalize(read(path))
    let previous = -1
    for (const name of names) {
      const start = bundle.indexOf(normalize(read(ext + '/' + name + '.' + ext)))
      assert.ok(start > previous, path + ' order or missing module: ' + name)
      previous = start
    }
    for (const file of files) {
      const markup = read(file)
      assert.equal(markup.split('/'+path+'?v=').length,2,file)
    }
    for (const file of originalFiles) {
      assert.ok(!read('classic/' + file).includes('/'+path),file)
    }
  }
  const $ = page('movies/index.html')
  const records = $('[data-entry]').length
  assert.ok(records >= 91)
  assert.equal($('.ae-shelves button[aria-controls="article-container"]').length,6)
  assert.equal($('.ae-film-picker output').text(),records + ' 条记录')
})
