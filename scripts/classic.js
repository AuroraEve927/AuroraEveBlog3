// Blog3 is a fixed release. Its documents and scripts travel together under
// /classic/, while unchanged photos, fonts and vendor libraries can be shared.
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { brotliDecompressSync } = require('node:zlib')
const { createHash } = require('node:crypto')
const { snapshot, updated } = JSON.parse(brotliDecompressSync(readFileSync(join(hexo.base_dir, 'tools/blog3.json.br'))))
hexo.extend.filter.register('before_post_render', post => {
  if (!post.source?.startsWith('_posts/') || !post.raw) return post
  const digest = createHash('sha256').update(post.raw.replace(/\r\n/g, '\n')).digest('hex')
  if (updated[digest]) post.updated = new Date(updated[digest])
  return post
})
const prefix = '/classic/'
const cleanPath = path => path.replace(/(^|\/)index\.html$/, '$1')
const pagePaths = new Set(Object.keys(snapshot).filter(path => path.endsWith('.html'))
  .map(path => '/' + cleanPath(path)))

hexo.extend.helper.register('classic_url', path => {
  const url = '/' + cleanPath(decodeURI(path || '').replace(/^\//, ''))
  return pagePaths.has(url) ? encodeURI('/classic' + url) : prefix
})

// Restore image addresses cited by the original Hexo troubleshooting post.
hexo.extend.generator.register('legacy-photos', () => ['DSC1903.jpg', '_DSC1926.jpg'].map(name => ({
  path: 'img404/' + name,
  data: readFileSync(join(hexo.source_dir, '我的第一篇博客', name.replace(/^_/, '')))
})))

// An example configuration line in the tutorial was auto-linked as a real URL.
const exampleLink = 'https://blog.auroraeve.com/' + encodeURIComponent('（你的主页链接）')
const repairExample = html => html.replace('href="' + exampleLink + '"', 'href="/"')
hexo.extend.filter.register('after_render:html', repairExample)

const assets = new Set([
  'pjax.min.js', 'lazyload.iife.min.js', 'snackbar.min.js', 'snackbar.min.css',
  'fancybox.umd.js', 'fancybox.css', 'instantpage.js', 'ali_iconfont_css.css',
  'waterfall.js', 'accesskey.js', 'qrcode.min.js', 'APlayer.min.css',
  'swiper.min.css', 'swiper.min.js', 'dark.js', 'progress_bar.css',
  'Meting2.min.js', 'APlayer.min.js', 'twikoo.all.min.js', 'social-share.min.js',
  'gsap.min.js', 'countup.js', 'pace.min.js', 'fjGallery.min.js', 'fjGallery.css'
])

// Use one comment backend (and one article path per thread) in both designs.
// These templates mount onto the original Blog3 markup.
function commentScripts() {
  const render = name => hexo.render.renderSync({
    path: join(hexo.theme_dir, 'layout/includes/third-party', name + '.pug'),
    engine: 'pug'
  }, {
    theme: hexo.theme.config,
    url_for: url => url,
    _p: hexo.theme.i18n._p(hexo.theme.i18n.languages)
  })
  return {
    loader: render('comments/loader'),
    comments: render('comments/twikoo'),
    recent: render('newest-comments/twikoo-comment')
  }
}

function classicHtml(path, html, widgets) {
  const target = encodeURI('/' + cleanPath(path))
  const backLink = '<a class="version-link" data-version data-no-instant href="' + target + '">返回新版</a>'
  return repairExample(html)
    .replaceAll('href="https://blog.auroraeve.com"', 'href="/"')
    .replaceAll('https://blog.auroraeve.com/oldabout/old"', 'https://blog.auroraeve.com/oldabout/oldindex.html"')
    .replace('href="/copyright"', 'href="https://creativecommons.org/licenses/by-nc-sa/4.0/"')
    .replace(/<a href="\/privacy"[^>]*>隐私政策<\/a>/, '<details class="message-note"><summary>留言须知</summary><p>评论由 Twikoo 提供。昵称和留言可能公开显示，请勿填写私人信息。</p></details>')
    .replace('href="/posts/571d.html"', 'href="https://www.apple.com.cn/macbook-pro/"')
    .replace(/<a [^>]*href="\/posts\/e140\.html"[^>]*>.*?<\/a>/, '')
    .replace(/data-lazy-src="(?:undefined|null)"/g, 'data-lazy-src="/img/friend_404.gif"')
    .replace(/(id="busuanzi_value_\w+">)<i class="anzhiyufont anzhiyu-icon-spinner anzhiyu-spin"><\/i>/g, '$1—')
    .replace(encodeURI('/categories/前端开发/'), encodeURI('/categories/教程/'))
    .replace(encodeURI('/categories/大学生涯/'), '/archives/2024/')
    .replace(encodeURI('/categories/生活日常/'), encodeURI('/categories/梦隙碎笔/'))
    .replace(/(<a\b[^>]*?\shref=")(?:https:\/\/blog\.auroraeve\.com)?\/(?!\/|assets\/|img\/|atom\.xml)/g, '$1/classic/')
    .replace(/(pjax\.loadUrl\((?:&quot;|["']))\/(?!\/)/g, '$1/classic/')
    .replace(/((?:src|href)=")\/(js|css|anzhiyu|json)\//g, '$1/classic/$2/')
    .replace('root: \'/\'', "root: '/classic/'")
    .replace('"path":"/search.xml"', '"path":"/classic/search.xml"')
    .replace('a:not([target="_blank"])', 'a:not([target="_blank"]):not([data-version])')
    .replace(/https:\/\/(?:cdn\.cbd\.int|npm\.elemecdn\.com|lf3-cdn-tos\.bytecdntp\.com)\/[^"'\s<]+\/([\w.-]+)(?=["'])/g,
      (url, file) => file === 'share.min.css' ? '/vendor/css/' + file : assets.has(file) ? '/vendor/' + file : url)
    .replace(/fetch\("https:\/\/v6-widget.51.la\/v6\/\/quote.js"\)[\s\S]*?(?=var pursuitInterval)/, '')
    .replace(/<script>[\s\S]*?<\/script>/g, script => {
      if (script.includes('twikoo.init(')) return widgets.comments
      if (script.includes('twikoo.getRecentComments(')) return widgets.recent
      return script
    })
    .replace(/<link [^>]*widget\.qweather\.net[^>]*>|<script src="https:\/\/widget\.qweather\.net[^>]*><\/script>/g, '')
    .replace("window.addEventListener('load',()=> { preloader.endLoading()", "document.addEventListener('DOMContentLoaded',()=> { preloader.endLoading()")
    .replace('},10000)', '},1500)')
    .replace('<div id="nav-right">', '<div id="nav-right">' + backLink)
    .replace('</head>', widgets.loader + '<meta name="robots" content="noindex,follow"><link rel="stylesheet" href="/css/version.css"></head>')
    .replace('</body>', '<script src="/js/version.js"></script></body>')
}

function classicFile([path, data], widgets) {
  // Redact a local notebook path in the served archive and search feed only.
  if (path.endsWith('.html') || path === 'search.xml') {
    data = data.replace(/<img\b[^>]*typora-user-images[^>]*image-20250728220307029[^>]*>/gi,
      '<span role="note">此处原截图仅保存在本机，暂时无法显示。</span>')
  }
  if (path.endsWith('.html')) data = classicHtml(path, data, widgets)
  // The snapshot is immutable. Limit these build-time compatibility fixes
  // to broken URLs and actions in the existing Blog3 markup.
  if (path === 'link/index.html' || path === 'fcircle/index.html') {
    data = data.replaceAll("this.src='undefined'", "this.src='/img/friend_404.gif'")
      .replaceAll('url(null)', 'none')
      .replace(/src="https:\/\/npm\.elemecdn\.com\/anzhiyu-theme-static@1\.1\.1\/friends\/[^"]+"/g,
        'src="/classic/js/anzhiyu/random_friends_post.js"')
  }
  if (path === 'js/anzhiyu/random_friends_post.js') {
    data = readFileSync(join(hexo.base_dir, 'tools/classic-friends.js'), 'utf8')
  }
  if (path === 'js/search/local-search.js') data = readFileSync(join(hexo.base_dir, 'tools/classic-search.js'))
  if (path === 'search.xml') data = data.replace(/(<url>|<link href=")\//g, '$1/classic/')
  if (path === 'anzhiyu/random.js') data = data.replace("loadUrl('/'+", "loadUrl('/classic/'+")
  if (path === 'js/main.js') {
    data = data
      .replace('isInViewPortOfOneNoDis(pageBottomDomFlag || percentage > 90)', '(pageBottomDomFlag ? isInViewPortOfOneNoDis(pageBottomDomFlag) : percentage > 90)')
      .replace('currentActive.classList.add("active");', 'if (!currentActive) return; currentActive.classList.add("active");')
      .replace('!parent.matches(".toc");', 'parent && parent.matches && !parent.matches(".toc");')
      .replace('const listenNavMusicPause = function () {', 'const listenNavMusicPause = function () { let attempts = 0;')
      .replace('if (navMusicEl && navMusicEl.querySelector', 'if (++attempts > 80) clearInterval(timer); if (navMusicEl && navMusicEl.querySelector')
      .replace('}, 16);', '}, 250);')
  }
  if (path === 'js/utils.js') {
    data = data.replaceAll('"/music/"', '"/classic/music/"')
      .replaceAll('"/json/music.json"', '"/classic/json/jsonmusic.json"')
      .replace('if (urlParams.get("id") && urlParams.get("server"))', 'if (/^[a-zA-Z0-9_-]{1,64}$/.test(urlParams.get("id") || "") && /^(netease|tencent|kugou|xiami|baidu)$/.test(urlParams.get("server")))')
      .replace('var url = "/page/"', 'var url = "/classic/page/"')
      .replace('pageNumber === 1 ? "/"', 'pageNumber === 1 ? "/classic/"')
      .replaceAll('decodeURIComponent(window.location.pathname)', 'decodeURIComponent(window.location.pathname).slice(8)')
  }
  return { path: 'classic/' + path, data }
}

hexo.extend.generator.register('blog3', () => {
  const widgets = commentScripts()
  const files = Object.entries(snapshot).map(file => classicFile(file, widgets))
  // Static archive routes bypass the normal HTML rendering filters.
  for (const name of ['classic/js/main.js', 'classic/js/anzhiyu/random_friends_post.js']) {
    const script = files.find(item => item.path === name)
    if (!script) continue
    const digest = createHash('sha256').update(script.data).digest('hex').slice(0, 12)
    for (const file of files) {
      if (file.path.endsWith('.html')) file.data = file.data.replace('src="/' + name + '"', 'src="/' + name + '?v=' + digest + '"')
    }
  }
  return files
})
