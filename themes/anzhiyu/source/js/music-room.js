// Bind the page player only while its page is present. The navigation player
// is independent, and survives ordinary PJAX navigation.
(() => {
  const choose = array => array[Math.floor(Math.random() * array.length)]
  const sourceURL = (server, id) => {
    if (server === 'netease') return 'https://music.163.com/#/playlist?id=' + id
    if (server === 'tencent') return 'https://y.qq.com/n/ryqq/playlist/' + id
    return ''
  }

  window.mountMusicRoom = () => {
    const panel = document.getElementById('anMusic-page')
    if (!panel || panel.dataset.mounted) return
    panel.dataset.mounted = 'true'
    const host = panel.querySelector('#anMusic-page-meting')
    const counter = panel.querySelector('#music-status')
    const source = panel.querySelector('#music-source')
    const params = new URLSearchParams(location.search)
    const custom = /^[a-zA-Z0-9_-]{1,64}$/.test(params.get('id') || '') &&
      /^(netease|tencent|kugou|xiami|baidu)$/.test(params.get('server') || '')
    const id = custom ? params.get('id') : '8152976493'
    const server = custom ? params.get('server') : 'netease'
    const abort = new AbortController()
    let active, local, usingLocal = false, timeout, generation = 0
    function status(text) {
      counter.textContent = text
      const url = sourceURL(server, id)
      source.hidden = !url
      if (url) source.href = url
    }
    function reset() {
      clearTimeout(timeout)
      ++generation
      // Removing a meting-js element runs its own disconnectedCallback.
      if (usingLocal && active) active.destroy()
      host.replaceChildren()
      active = null
    }
    function unavailable() {
      clearTimeout(timeout)
      status('歌单暂时不可用，请稍后重试。也可以切换到收藏歌单。')
    }
    function bind(player) {
      clearTimeout(timeout)
      if (!host.isConnected || !player) return
      active = player
      const label = usingLocal ? '收藏歌单' : '在线歌单'
      status(label + ' · ' + active.list.audios.length + ' 首')
      function updateCover() {
        const tile = panel.querySelector('.aplayer-pic')
        if (tile) panel.style.setProperty('--ae-song-cover', tile.style.backgroundImage || 'none')
      }
      player.on('listswitch', updateCover)
      player.on('play', () => {
        document.querySelector('#nav-music meting-js')?.aplayer?.pause()
        updateCover()
      })
      player.on('error', () => { if (player === active && host.isConnected) status('这首歌暂时无法播放，请换一首或在原站打开。') })
      updateCover()
      const list = host.querySelector('.aplayer-list ol')
      if (list) {
        list.tabIndex = 0
        list.setAttribute('aria-label', '歌曲列表')
        list.querySelectorAll('li').forEach(li => {
          li.tabIndex = 0
          li.setAttribute('role', 'button')
        })
      }
      const picture = host.querySelector('.aplayer-pic')
      if (picture) {
        picture.tabIndex = 0
        picture.setAttribute('role','button')
        picture.setAttribute('aria-label','播放或暂停')
      }
      for (const [key, name] of Object.entries({play:'播放或暂停', back:'上一首', forward:'下一首', loop:'循环模式', order:'播放顺序', menu:'显示或收起歌单', volume:'音量', lrc:'歌词'})) {
        host.querySelectorAll('.aplayer-icon-' + key).forEach(el => el.setAttribute('aria-label', name))
      }
    }
    function online() {
      reset()
      usingLocal = false
      status('正在读取歌单…')
      const element = document.createElement('meting-js')
      for (const [key, value] of Object.entries({
        id, server, type:'playlist', mutex:true, autoplay:false, preload:'none',
        theme:'#275acc', order:'list', 'list-max-height':'50vh'
      })) element.setAttribute(key,value)
      element.addEventListener('meting:ready', () => bind(element.aplayer), {once:true})
      element.addEventListener('meting:error', unavailable, {once:true})
      timeout = setTimeout(unavailable, 15000)
      host.appendChild(element)
    }
    async function songs() {
      if (!local) {
        const response = await fetch('/json/jsonmusic.json', {signal:abort.signal})
        if (!response.ok) throw new Error('playlist unavailable')
        local = await response.json()
        if (!Array.isArray(local) || !local.length) { local = null; throw new Error('playlist empty') }
      }
      return local
    }
    async function favorites(shuffle) {
      const token = generation
      try {
        const data = await songs()
        if (token !== generation || !host.isConnected) return
        if (!window.APlayer) await window.loadBlogPlayer()
        if (token !== generation || !host.isConnected) return
        reset()
        usingLocal = true
        const node = document.createElement('div')
        host.append(node)
        bind(new APlayer({container:node,audio:data.slice(),preload:'none',autoplay:false,mutex:true,lrcType:3,listMaxHeight:'50vh'}))
        if (shuffle) active.list.switch(Math.floor(Math.random()*data.length))
      } catch { if (!abort.signal.aborted) unavailable() }
    }

    panel.querySelector('#anMusicRefreshBtn').addEventListener('click', async () => {
      local = null
      if (!customElements.get('meting-js')) await window.loadBlogPlayer()
      if (panel.isConnected) online()
    })
    panel.querySelector('#anMusicSwitching').addEventListener('click', () => usingLocal ? online() : favorites(false))
    panel.querySelector('#anMusicBtnGetSong').addEventListener('click', async () => {
      if (!active) return favorites(true)
      const player = active
      try {
        const track = choose(await songs())
        if (player !== active || !panel.isConnected) return
        let index = player.list.audios.findIndex(song => song.url === track.url)
        if (index < 0) {
          index = player.list.audios.length
          player.list.add([track])
        }
        player.list.switch(index)
      } catch { if (!abort.signal.aborted) unavailable() }
    })
    panel.addEventListener('keydown', e => {
      const control = e.target.closest('li[role=button],.aplayer-pic[role=button]')
      if (!control || !['Enter',' '].includes(e.key) || !active) return
      e.preventDefault()
      if (control.matches('.aplayer-pic')) active.toggle()
      else control.click()
    })
    document.addEventListener('keydown', e => {
      if (!active || !panel.isConnected || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey ||
          e.target.closest('input, textarea, select, button, a, dialog, [contenteditable], .aplayer-list') ||
          document.querySelector('dialog[open],#sidebar-menus.open,#console.show')) return
      switch (e.code) {
        case 'Space': active.toggle(); break
        case 'ArrowLeft': active.skipBack(); break
        case 'ArrowRight': active.skipForward(); break
        case 'ArrowUp': active.volume(Math.min(1, active.audio.volume + .1), true); break
        case 'ArrowDown': active.volume(Math.max(0, active.audio.volume - .1), true); break
        default: return
      }
      e.preventDefault()
    }, {signal:abort.signal})
    document.addEventListener('pjax:send', () => {
      abort.abort()
      clearTimeout(timeout)
      ++generation
      active?.pause()
      if (active && usingLocal) active.destroy()
      active = null
    }, {once:true})
    if (GLOBAL_CONFIG.music_page_default === 'custom') favorites(false)
    else online()
  }
})()
