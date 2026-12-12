const { load } = require('cheerio')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')


const albums = hexo.render.renderSync({
  engine: 'yaml', text: readFileSync(join(hexo.source_dir, '_data/album.yml'), 'utf8')
})
const places = {
  2025: '南大门星轨 · 梅干岭银河',
  2024: '英仙座流星雨 · 江郎山 · 太子湾',
  2023: '香港 · 湘湖 · 无锡',
  2022: '舟山 · 大同 · 西安'
}
function dateOf(date) {
  return (date instanceof Date ? date.toISOString().slice(0, 10) : String(date))
    .replace(/-(\d)\b/g, '-0$1')
}
const books = albums.filter(a => /^\/\d{4}Yearbook/.test(a.path_name)).map(a => {
  const year = a.path_name.slice(1, 5)
  const entries = a.album_list.flatMap(item => item.image.map(src => ({
    src, content: item.content, date: dateOf(item.date),
    caption: item.content.replace(/^\d{8}/, ''), address: item.address, from: item.from, link: item.link
  })))
  return { year, cover: a.cover, url: '/' + year + 'Yearbook/', places: places[year] || a.description, entries }
})

hexo.extend.helper.register('photo_years', () => books)
hexo.extend.helper.register('photo_collection', function (page) {
  const route = '/' + page.path.replace(/index\.html$/, '')
  const book = books.find(b => b.url === route)
  if (book) return book
  // Use the actual yearbook titles to curate small series. Never infer a
  // contributor, a location or a date from the theme's commented examples.
  const series = {
    '/dailyPhoto/': ['日常生活', ['湘湖骑行','坐飞机回家','魔方赛','七彩社区','紫金港看雪','灿若星辰灯']],
    '/wordScenery/': ['世界各地风景', ['中国香港','衢州江郎山','梅干岭','西安钟楼','无锡蠡湖','山西大同','舟山','无锡惠山古镇']]
  }[route]
  if (!series) return { entries: [] }
  const all = books.flatMap(b => b.entries)
  return {
    places: '选自历年相册 · 按主题重看',
    entries: series[1].map(label => all.find(it => it.caption.includes(label))).filter(Boolean)
  }
})
hexo.extend.helper.register('friend_sites', links => {
  const entries = (links || []).filter(group => !group.lost_contact).flatMap(group => group.link_list || [])
  return Array.from(new Map(entries.map(item => [item.link, item])).values())
})

hexo.extend.helper.register('entry_headings', content => {
  const $ = load(content || '', null, false)
  return $('h2[id],h3[id],h4[id],h5[id],h6[id]').toArray().map(el => ({
    level: Number(el.name[1]), id: el.attribs.id, text: $(el).text().trim()
  })).filter(item => item.text)
})

// A list is built from the same Markdown as the TOC. The original order,
// grouping, annotations and URLs remain readable without JavaScript.
hexo.extend.helper.register('directory_view', (content, movies) => {
  const $ = load(content || '', null, false)
  const groups = []
  const seen = new Set()
  const aliases = {
    '🎬-在看-NEXT': '在看-NEXT', '🍿-想看的电影': '想看的电影',
    '🎬-看过的电影': '看过的电影', '🌟-最爱的电影': '最爱的电影',
    'TOP1-星际穿越': 'TOP1', 'TOP2-流浪地球2': 'TOP2'
  }
  if (!movies) {
    $('.flink-list-card').each((_, el) => {
      const a = $(el)
      const title = a.find('.flink-sitename').text().trim() || a.attr('title')
      const text = $('<span></span>').text(title)
      a.empty().append(text).attr('rel', 'noopener noreferrer')
    })
    const links = $('.flink-list-card')
    if (links.length) $('.flink').first().replaceWith($('<div class="btn-center"></div>').append(links))
    $('.btn-center a').each((i, el) => {
      const a = $(el)
      const title = a.text().trim()
      const url = new URL(el.attribs.href, 'https://blog.auroraeve.com/')
      a.removeAttr('style class').addClass('ae-directory-site')
      a.attr({ rel:'noopener noreferrer', 'data-entry':'', 'data-tint': String(i % 5) })
      a.prepend($('<b aria-hidden="true"></b>').text(Array.from(title)[0]?.toUpperCase()))
      a.append($('<small></small>').text(url.hostname.replace(/^www\./, '')))
      seen.add(url.href)
    })
  } else {
    $('h2[id],h3[id]').each((_, el) => {
      if (aliases[el.attribs.id]) $(el).prepend($('<span class="ae-alias"></span>').attr('id', aliases[el.attribs.id]))
    })
  }
  if (!movies) {
    // Keep the original destination as a historical reference when there is
    // a verified replacement. Include both in search and counts.
    const changes = {
      'https://www.disneyplusfreetrial.com/': ['Disney+', 'https://www.disneyplus.com/'],
      'https://xuan-insr.github.io/': ['咸鱼暄的代码空间', 'https://open-xuan.github.io/']
    }
    $('.ae-directory-site').each((_, el) => {
      const item = $(el)
      const updated = changes[el.attribs.href]
      if (updated) {
        const current = item.clone().attr('href', updated[1])
        current.find('small').text(new URL(updated[1]).hostname)
        current.find('span').first().text(updated[0])
        item.before(current)
        item.find('span').first().append(' · 旧址')
        seen.add(updated[1])
      }
      const unavailable = new Set(['www.disneyplusfreetrial.com','xuan-insr.github.io','www.hippter.com',
        'tool.bluesdawn.top','xiaozhangstu.com','yym4.com'])
      if (unavailable.has(new URL(el.attribs.href).hostname) || el.attribs.href.endsWith('/137621365')) {
        item.find('small').append(' · 访问异常')
      }
    })
  }
  const headers = $.root().children(movies ? 'h2[id]' : 'h2[id],h3[id]').get()
  for (const [i, el] of headers.entries()) {
    const heading = $(el)
    const id = heading.attr('id')
    const title = heading.text().trim()
    const block = heading.nextUntil(movies ? 'h2[id]' : 'h2[id],h3[id]')
    if (!movies && id === '宝藏网站合集') {
      heading.addClass('ae-directory-lead')
      heading.contents().not('.headerlink').remove()
      heading.append('收藏缘起')
      block.filter('blockquote').addClass('ae-original-intro')
      continue
    }
    const section = $('<section class="ae-directory-group"></section>').attr('data-group', id)
    heading.before(section)
    section.append(heading).append(block)
    if (movies) {
      section.attr('data-shelf', ['current','want','seen','favorite','tutorial'][i] || 'other')
      section.children('ul').each((n, list) => {
        $(list).addClass(n === 0 ? 'ae-title-list' : 'ae-video-list')
        $(list).children('li').attr('data-entry', '')
      })
      if (i === 3) section.children('h3').attr('data-entry', '')
      if (i === 4) section.children('p').attr('data-entry', '')
    } else {
      // Keep each heading meaningful when other categories are filtered out.
      el.name = 'h2'
      section.children('p').addClass('ae-group-name')
    }
    const n = section.find('[data-entry]').length
    const display = movies ? title.replace(/^[^一-龥]+/u,'').replace(/ NEXT$/, '') : title
    groups.push({ id, title:display, size:n })
  }
  return { html: $.html(), groups, total: $('[data-entry]').length, sites: seen.size }
})

hexo.extend.helper.register('archive_years', function () {
  const years = new Map()
  for (const post of this.site.posts.toArray()) {
    const name = post.date.format('YYYY')
    const month = post.date.format('MM')
    if (!years.has(name)) years.set(name, { year:name, count:0, months:new Map() })
    const group = years.get(name)
    group.count++
    group.months.set(month, 1 + (group.months.get(month) || 0))
  }
  return [...years.values()].sort((a,b) => Number(b.year) - Number(a.year))
})

hexo.extend.helper.register('topic_list', function (type) {
  const categories = type === 'categories'
  return this.site[type].toArray().map(topic => {
    const url = '/' + topic.path
    const path = decodeURI(url).split('/').filter(Boolean).slice(1)
    return { name: topic.name, label: categories ? path.join(' / ') : topic.name,
      count: topic.length, url, parent: path.length > 1 ? path.slice(0,-1).join(' / ') : '' }
  }).sort((a,b) => b.count - a.count || a.label.localeCompare(b.label, 'zh-CN'))
})

hexo.extend.helper.register('sky_photos', function (selection = []) {
  return selection.flatMap(item => {
    for (const book of books) {
      const index = book.entries.findIndex(entry => entry.content === item.original)
      if (index === -1) continue
      const photo = book.entries[index]
      const info = this.picture_info(photo.src)
      return [{ title:item.title, date:photo.date, year:book.year, path:book.url + '#photo-' + (index + 1),
        src:info.large || info.preview || photo.src }]
    }
    return []
  })
})

// Both variants are build artifacts of the author's existing homepage photos.
// Unregistered covers continue to work at their original URL.
const cards = new Set(require('node:fs').readdirSync(join(hexo.source_dir, 'images/cards')))
const widths = { ride: 2041, 'star-trails': 1024, 'milky-way': 1280, evening: 960 }
hexo.extend.helper.register('card_cover', src => {
  const name = src?.split('/').pop()
  return src?.startsWith('/images/home/') && cards.has(name) ? '/images/cards/' + name : src
})
hexo.extend.helper.register('cover_sizes', src => {
  if (!src?.startsWith('/images/home/')) return
  const key = src.split('/').pop().split('.')[0]
  if (widths[key] && cards.has(key + '-790.webp')) {
    return '/images/cards/' + key + '-790.webp 790w, ' + src + ' ' + widths[key] + 'w'
  }
})
