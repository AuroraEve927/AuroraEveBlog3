// Keep the theme's render-critical dependencies on the site's own origin.
const { readFileSync } = require('node:fs')
const { join, basename } = require('node:path')

const files = [
  'pjax/pjax.min.js',
  'anzhiyu-theme-static/img/Theme-AnZhiYu-2E67D3.svg',
  ...['Frame-Hexo.svg','Source-Github.svg','Copyright-BY-NC-SA.svg'].map(file => 'anzhiyu-blog-static/img/badge/' + file),
  'anzhiyu-blog-static/img/badge/安知鱼-上班摸鱼中.svg',
  'anzhiyu-blog-static/img/badge/安知鱼-下班啦.svg',
  ...['violet.jpg','before.png','line.png','after.png'].map(file => 'hexo-butterfly-envelope/lib/' + file),
  'pace-js/pace.min.js',
  'flickr-justified-gallery/dist/fjGallery.min.js',
  'flickr-justified-gallery/dist/fjGallery.css',
  '@fancyapps/ui/dist/fancybox/fancybox.umd.js',
  '@fancyapps/ui/dist/fancybox/fancybox.css',
  'vanilla-lazyload/dist/lazyload.iife.min.js',
  'node-snackbar/dist/snackbar.min.js',
  'node-snackbar/dist/snackbar.min.css',
  'instant.page/instantpage.js',
  'qrcodejs/qrcode.min.js',
  'twikoo/dist/twikoo.all.min.js',
  'butterfly-extsrc/sharejs/dist/js/social-share.min.js',
  'butterfly-extsrc/sharejs/dist/css/share.min.css',
  ...['eot', 'svg', 'ttf', 'woff'].map(ext => 'butterfly-extsrc/sharejs/dist/fonts/iconfont.' + ext),
  'anzhiyu-blog-static/js/APlayer.min.js',
  'anzhiyu-meting-static/assets/js/Meting2.min.js',
  'anzhiyu-theme-static/icon/ali_iconfont_css.css',
  'anzhiyu-theme-static/icon/font_2508400_fpn9ui60u6q.woff2',
  'anzhiyu-theme-static/swiper/swiper.min.js',
  'anzhiyu-theme-static/swiper/swiper.min.css',
  'anzhiyu-theme-static/waterfall/waterfall.js',
  'anzhiyu-theme-static/accesskey/accesskey.js',
  'anzhiyu-theme-static/countup/countup.js',
  'anzhiyu-theme-static/gsap/gsap.min.js',
  'anzhiyu-theme-static/aplayer/APlayer.min.css',
  'anzhiyu-theme-static/progress_bar/progress_bar.css',
  'anzhiyu-theme-static/dark/dark.js'
]

hexo.extend.generator.register('local-theme-assets', () => files.map(file => {
  let data = readFileSync(join(hexo.base_dir, 'node_modules', file))
  // APlayer 1.10.1 destroys a player by assigning an empty audio URL.
  // Chromium can then fire "error" and skip to a removed song two seconds
  // later. End the source cleanly and cancel retries for disposed players.
  if (file.endsWith('/APlayer.min.js')) {
    const destroy = 'this.audio.src="",this.timer.destroy()'
    const retry = 'e.skipForward(),e.paused||e.play()'
    data = data.toString()
    if (!data.includes(destroy) || !data.includes(retry)) throw new Error('Review APlayer cleanup for this version')
    data = data
      .replace(destroy, 'this.audio.removeAttribute("src"),this.audio.load(),this.timer.destroy()')
      .replace(retry, 'e.container.isConnected&&e.container.querySelector(".aplayer-body")&&(e.skipForward(),e.paused||e.play())')
  }
  // Meting 2.0.1 normally throws on a failed playlist fetch or when PJAX
  // removes a still-loading player. Keep those failures inside the widget.
  if (file.endsWith('/Meting2.min.js')) {
    data = data.toString()
      .replace('this.aplayer=new APlayer(a)', 'this.aplayer=new APlayer(a);this.dispatchEvent(new Event("meting:ready",{bubbles:true}))')
      .replace('this.aplayer.destroy()', 'this.aplayer?.destroy()')
      .replace('.then(a=>this._loadPlayer(a))', '.then(a=>{if(this.isConnected && Array.isArray(a) && a.length)this._loadPlayer(a);else throw Error()}).catch(()=>this.dispatchEvent(new Event("meting:error",{bubbles:true})))')
  }
  const destination = file.match(/dist\/((?:css|fonts)\/.+)$/)?.[1] || basename(file)
  return { path: 'vendor/' + destination, data }
}))
