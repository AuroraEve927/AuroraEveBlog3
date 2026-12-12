const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { text } = require('node:stream/consumers')
const { load } = require('cheerio')

const readData = name => hexo.render.renderSync({
  engine: 'yaml',
  text: readFileSync(join(hexo.source_dir, '_data', name + '.yml'), 'utf8')
})
const articles = readData('reading')
const postAuthor = post => post.copyright_author || post.author || hexo.config.author

const pages = {
  '/': ['摄影、旅行、技术与生活。读一篇随笔，或是在历年相册里找一段光。', 'ride'],
  '/movies/': ['正在追的剧、待看的电影、看过的作品和最喜欢的几部电影，附个人评分与进度。', 'campus'],
  '/STARS/': ['按类别、站名和域名查找常用网站，收藏英语学习、论坛、创意素材和实用工具。', 'lake'],
  '/album/': ['按年份和主题翻阅摄影作品，看看梅干岭的银河、校园星轨和沿途的风景。', 'milky-way'],
  '/wordScenery/': ['在历年摄影作品中，按地点翻看旅途中的山水和城市。', 'park'],
  '/dailyPhoto/': ['从骑行、回家、校园和社区的照片中，找回生活里的片刻。', 'xianghu'],
  '/oldabout/': ['AuroraEve 的名字、生活记录、梦想清单，以及从早期建站到 Blog4 的更新日志。', 'evening'],
  '/oldabout/oldindex.html': ['留在旧稿里的自我介绍、随笔和博客历史。新的站点记录请看关于与更新日志。', 'sunset'],
  '/about/': ['关于 AuroraEve 的兴趣、学习经历、摄影、观影和音乐偏好。', 'avatar'],
  '/equipment/': ['按生产力和出行分类的装备清单，附规格、使用记录与相关链接。', 'flight'],
  '/essay/': ['即刻短文，按时间浏览短句、配图、视频和音乐。', 'tulips'],
  '/comments/': ['给 AuroraEve 留言，或读一读小屋访客们的来信。', 'evening'],
  '/link/': ['博客友人帐，认识更多有趣的博主，查看交换友链的说明和联系方式。', 'xianghu'],
  '/fcircle/': ['从友人帐出发，随意挑一家朋友的博客去串门。', 'lake'],
  '/music/': ['在音乐馆浏览歌单，选择想听的歌。', 'vinyl'],
  '/categories/': ['按主题访问博客文章，查看各分类的文章数量与子分类。', 'tower'],
  '/tags/': ['从全部标签中寻找感兴趣的关键词，按时间阅读相关文章。', 'tower'],
  '/404.html': ['未找到这个地址，可以从首页、搜索或文章归档重新开始。', 'ride']
}

hexo.extend.helper.register('reading_entry', post => articles[post.slug] || {})

hexo.extend.helper.register('reading_meta', function (page, originalTitle, canonical) {
  const route = decodeURI(new URL(canonical).pathname)
  const profile = articles[page.slug]
  const [intro, cover] = pages[route] || []
  const pageNumber = Number(page.current || 1)
  const part = pageNumber > 1 ? ' · 第 ' + pageNumber + ' 页' : ''
  const isArticle = this.is_post()
  const home = this.is_home()
  const yearbook = route.match(/^\/(\d{4})Yearbook\/$/)
  let title = originalTitle
  let desc = intro || profile?.summary || page.description
  let image = cover || 'tower'
  if (route === '/oldabout/oldindex.html') title = '关于我 · 历史存稿'
  if (page.slug === '智慧的学问_24版') title = '智慧的学问 · 2024 版'
  if (home) {
    title = pageNumber === 1 ? hexo.config.title + ' - ' + hexo.config.subtitle : '全部文章' + part
    desc = pages['/'][0] + part
    image = 'ride'
  } else if (this.is_archive()) {
    const span = page.year ? page.year + ' 年' + (page.month ? ' ' + page.month + ' 月' : '') : '全部年份'
    title = '文章归档 · ' + span + part
    desc = '按发表日期查看' + span + '的博客文章' + part + '。'
  } else if (this.is_tag() || this.is_category()) {
    const category = this.is_category()
    const term = category ? route.split('/').slice(2).filter(Boolean).join(' / ') : page.tag
    title = (category ? '分类' : '标签') + ' · ' + term + part
    desc = '浏览' + (category ? '分类' : '标签') + '「' + term + '」下的文章' + part + '，按发布日期排列。'
  } else if (yearbook) {
    const book = this.photo_years().find(b => b.year === yearbook[1])
    if (book) {
      desc = book.year + ' 年摄影集，' + book.places + '，共 ' + book.entries.length + ' 条记录。'
      image = this.picture_info(book.cover).preview || image
    }
  }
  const selected = isArticle && page.cover ? page.cover : (image.startsWith('/') ? image : '/images/home/' + image + '.webp')
  const picture = new URL(selected, hexo.config.url).href
  const description = desc || this.page_description() || hexo.config.description
  const author = isArticle ? postAuthor(page) : hexo.config.author
  const schema = {
    '@context': 'https://schema.org',
    '@type': isArticle ? 'BlogPosting' : home ? 'WebSite' : 'WebPage',
    url: canonical, name: title, description, image: picture, inLanguage: hexo.config.language
  }
  if (isArticle) Object.assign(schema, {
    headline: title, datePublished: page.date.toISOString(), dateModified: page.updated.toISOString(),
    author: { '@type': 'Person', name: author }, mainEntityOfPage: canonical
  })
  return {
    title, description, picture, canonical, author,
    tab: home && pageNumber === 1 ? title : title + ' | ' + hexo.config.title,
    robots: route === '/404.html' ? 'noindex,follow' : 'index,follow',
    json: JSON.stringify(schema).replace(/</g, '\\u003c')
  }
})

// Atom entries otherwise inherit the publisher's name, even on signed essays.
hexo.extend.filter.register('after_generate', async () => {
  const feed = hexo.route.get('atom.xml')
  if (!feed) return
  const authors = new Map(hexo.locals.get('posts').toArray()
    .filter(post => postAuthor(post) !== hexo.config.author)
    .map(post => [decodeURI(post.permalink), postAuthor(post)]))
  if (!authors.size) return
  const $ = load(await text(feed), { xml: true })
  $('feed > entry').each((_, el) => {
    const author = authors.get(decodeURI($(el).children('id').text()))
    if (author && !$(el).children('author').length) {
      $(el).children('id').after($('<author/>').append($('<name/>').text(author)))
    }
  })
  hexo.route.set('atom.xml', $.xml())
}, 40)

// Normalize the two generated indexes together. Keep original article URLs,
// tag/category listings and historical HTML. Never match "oldindex.html".
hexo.extend.filter.register('after_generate', async () => {
  const stream = hexo.route.get('sitemap.xml')
  if (!stream) return
  const $ = load(await text(stream), { xml: true })
  const seen = new Set()
  $('url').each((_, el) => {
    const loc = $(el).children('loc')
    const url = new URL(loc.text(), hexo.config.url)
    url.pathname = url.pathname.replace(/\/index\.html$/, '/')
    if (url.pathname.endsWith('.json') || url.pathname.startsWith('/classic/') ||
        url.pathname === '/404.html' || seen.has(url.href)) {
      $(el).remove()
      return
    }
    loc.text(url.href)
    seen.add(url.href)
  })
  for (const route of ['/archives/', '/comments/']) {
    const href = new URL(route, hexo.config.url).href
    if (!seen.has(href) && hexo.route.get(route.slice(1) + 'index.html')) {
      $('urlset').append('<url><loc>' + href + '</loc></url>')
      seen.add(href)
    }
  }
  hexo.route.set('sitemap.xml', $.xml())
  hexo.route.set('sitemap.txt', [...seen].join('\n') + '\n')
}, 40)
