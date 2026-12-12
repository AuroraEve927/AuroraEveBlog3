// Reproduce the frozen, portable Blog3 snapshot from the original deployment commit.
// Read Git blobs, not a checkout with platform-specific line endings.
const { execFileSync } = require('node:child_process')
const { writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { brotliCompressSync, constants } = require('node:zlib')
const { createHash } = require('node:crypto')

const rev = '13db8891b0ac64c7bf4056e675c2f36fc88a30cf'
const cwd = process.argv[2] || '.deploy_git'
const git = (args, input) => execFileSync('git', args, { cwd, input, maxBuffer: 32 << 20 })
const names = git(['ls-tree', '-r', '-z', '--name-only', rev]).toString().split('\0')
  .filter(name => /\.(html|css|js|json)$|^search\.xml$/.test(name))
const input = names.map(name => rev + ':' + name + '\n').join('')
const blobs = git(['cat-file', '--batch'], input)
let offset = 0
const snapshot = {}
for (const name of names) {
  const end = blobs.indexOf(10, offset)
  const [, kind, size] = blobs.toString('ascii', offset, end).split(' ')
  if (kind !== 'blob') throw new Error('Missing deployment file ' + name)
  snapshot[name] = blobs.toString('utf8', end + 1, end + 1 + Number(size))
  offset = end + Number(size) + 2
}
if (offset !== blobs.length || !snapshot['index.html']) throw new Error('Invalid Blog3 snapshot')
// Preserve real modification times for unchanged articles, independent of clone time.
const updated = {}
for (const [path, html] of Object.entries(snapshot)) {
  const match = path.match(/^\d{4}\/\d{2}\/\d{2}\/([^/]+)\/index\.html$/)
  if (!match) continue
  const source = 'source/_posts/' + match[1] + '.md'
  const original = execFileSync('git', ['show', 'e6bb4ce2286fd1430fd40b22d9bd4c9c1c822dae:' + source], { encoding: 'utf8' })
  const digest = createHash('sha256').update(original.replace(/\r\n/g, '\n')).digest('hex')
  updated[digest] = html.match(/class="post-meta-date-updated"[^>]*datetime="([^"]+)"/)[1]
}
const data = brotliCompressSync(JSON.stringify({ snapshot, updated }), { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } })
writeFileSync(join(__dirname, 'blog3.json.br'), data)
console.log(names.length + ' files, ' + data.length + ' bytes from ' + rev)
