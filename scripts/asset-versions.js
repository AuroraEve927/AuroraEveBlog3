// The active Nginx host caches .css and .js for 12 hours. A returning reader
// may still have Blog3's /js/main.js stored when the new homepage loads.
const { createHash } = require('node:crypto')
const { buffer } = require('node:stream/consumers')

const versions = new Map()
hexo.extend.filter.register('after_generate', async () => {
  versions.clear()
  const paths = hexo.route.list().filter(path => /^(?:js|css|anzhiyu|vendor)\/.*\.(?:js|css)$/.test(path))
  await Promise.all(paths.map(async path => {
    const content = await buffer(hexo.route.get(path))
    versions.set('/' + path, createHash('sha256').update(content).digest('hex').slice(0, 12))
  }))
})

// Only version local script and stylesheet URLs. Leave article links alone.
hexo.extend.filter.register('after_render:html', html => html.replace(
  /(<(?:script|link)\b[^>]*?\s(?:src|href)=")(\/[^"?#]+?\.(?:js|css))"/g,
  (match, prefix, url) => versions.has(url) ? prefix + url + '?v=' + versions.get(url) + '"' : match
))
