const { load } = require('cheerio')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const journal = hexo.render.renderSync({
  text: readFileSync(join(hexo.source_dir, '_data/journal.yml'), 'utf8'), engine: 'yaml'
})

// Use the same cover in the feed, archive, article header and search results.
// Leave explicitly disabled covers and future authors' own URLs alone.
hexo.extend.filter.register('before_post_render', post => {
  if (!post.source?.startsWith('_posts/') || post.cover === false) return post
  const { covers, fallbackPhotos } = journal
  const local = covers[post.slug]
  if (!local && post.cover) return post
  const id = Array.from(post.slug).reduce((sum, char) => sum + char.codePointAt(0), 0)
  post.cover = '/images/home/' + (local || fallbackPhotos[id % fallbackPhotos.length]) + '.webp'
  return post
}, 5)

function textFrom(html) {
  const $ = load(html || '', null, false)
  $('script,style,iframe,svg,.gutter').remove()
  $('p,li,h1,h2,h3,h4,h5,h6,br,td,th,blockquote').after(' ')
  return $.root().text().replace(/\s+/g, ' ').trim()
}

hexo.extend.helper.register('journal_summary', article => {
  const description = hexo.extend.helper.get('reading_entry')(article).summary || journal.summaries[article.slug] || article.description
  if (description) return description
  let text = textFrom(article.content)
  if (text.startsWith(article.title)) text = text.slice(article.title.length).trim()
  return text.length > 68 ? text.slice(0, 68) + '…' : text
})

hexo.extend.helper.register('journal_posts', items => items.flatMap(item => {
  const post = hexo.locals.get('posts').findOne({ slug: item.slug })
  return post ? [{ ...item, post }] : []
}))

// Keep the original search.xml endpoint. The new UI needs only text and metadata.
hexo.extend.generator.register('journal-search', ({ posts }) => ({
  path: 'journal-search.json',
  data: JSON.stringify(posts.sort('date', -1).toArray()
    .filter(post => post.indexing !== false)
    .map(post => ({
      title: post.slug === '智慧的学问_24版' ? '智慧的学问 · 2024 版' : post.title || post.slug,
      url: '/' + post.path,
      archived: hexo.extend.helper.get('classic_url')(post.path) !== '/classic/',
      tags: post.tags.map(tag => tag.name),
      categories: post.categories.map(category => category.name),
      date: post.date.format('YYYY-MM-DD'),
      content: textFrom(post.content)
    })))
}))
