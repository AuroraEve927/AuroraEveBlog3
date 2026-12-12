// Keep the theme's render-critical dependencies on the site's own origin.
const { readFileSync } = require('node:fs')
const { join, basename } = require('node:path')

const files = [
  'pjax/pjax.min.js',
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
  // Meting 2.0.1 normally throws on a failed playlist fetch or when PJAX
  // removes a still-loading player. Keep those failures inside the widget.
  if (file.endsWith('/Meting2.min.js')) {
    data = data.toString()
      .replace('this.aplayer.destroy()', 'this.aplayer?.destroy()')
      .replace('.then(a=>this._loadPlayer(a))', '.then(a=>{if(this.isConnected && Array.isArray(a) && a.length)this._loadPlayer(a);else throw Error()}).catch(()=>this.dispatchEvent(new Event("meting:error",{bubbles:true})))')
  }
  const destination = file.match(/dist\/((?:css|fonts)\/.+)$/)?.[1] || basename(file)
  return { path: 'vendor/' + destination, data }
}))
