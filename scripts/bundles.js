// Keep each original URL for older HTML and /classic/. Modern pages request
// the shared modules together, in the same order as the original link tags.
const { readFileSync } = require('node:fs')
const { join } = require('node:path')

const styles = ['version', 'aurora', 'search', 'photo-journal', 'sky', 'reading-position', 'reader', 'collections']
const scripts = ['version', 'aurora', 'photo-journal', 'sky', 'reading-position', 'collections', 'reading-tools']

function combine(root, ext, names) {
  const modules = names.map(name => readFileSync(join(root, ext, name + '.' + ext), 'utf8'))
  return { path: ext + '/blog4.' + ext, data: modules.join(ext === 'js' ? '\n;\n' : '\n') }
}

hexo.extend.generator.register('blog4-bundles', () => [
  combine(hexo.source_dir, 'css', styles),
  combine(join(hexo.theme_dir, 'source'), 'js', scripts)
])
