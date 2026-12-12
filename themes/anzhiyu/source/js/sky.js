// An independent, opt-in photo viewer. No timers or photo fetches until opened.
(() => {
  function light(opener) {
    const dialog = document.getElementById('ae-sky')
    if (!dialog || dialog.open) return
    const photos = Array.from(dialog.querySelectorAll('[data-sky-src]'), el => el.dataset)
    if (!photos.length) return
    const picture = dialog.querySelector('.ae-sky-image')
    const caption = dialog.querySelector('.ae-sky-title')
    const time = dialog.querySelector('time')
    const year = dialog.querySelector('.ae-sky-year')
    const index = dialog.querySelector('.ae-sky-index')
    const message = dialog.querySelector('.ae-sky-unavailable')
    const skip = dialog.querySelector('[data-sky-action=skip]')
    const replay = dialog.querySelector('[data-sky-action=replay]')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const state = new AbortController()
    const options = { signal: state.signal }
    const position = scrollY
    let current = 0
    let timer, touch, leaving = false
    const number = n => String(n).padStart(2, '0')

    function reveal() {
      clearTimeout(timer)
      dialog.classList.remove('ae-sky-drawing')
      if (document.activeElement === skip) replay.focus({ preventScroll: true })
      skip.hidden = true
    }

    function draw() {
      reveal()
      if (reduced.matches) return
      // Replaying is explicit. Synchronize the CSS drawing, then reveal the
      // photograph even if the browser does not fire an animationend event.
      skip.hidden = false
      void dialog.offsetWidth
      dialog.classList.add('ae-sky-drawing')
      timer = setTimeout(reveal, 2450)
    }

    function show(offset) {
      reveal()
      current = (current + offset + photos.length) % photos.length
      const { skyTitle, skySrc, skyYear, skyDate, skyLink } = photos[current]
      message.hidden = true
      picture.hidden = false
      picture.alt = skyTitle
      picture.src = skySrc
      caption.textContent = skyTitle
      index.textContent = number(current + 1) + ' / ' + number(photos.length)
      time.textContent = skyDate.replaceAll('-', '.')
      time.dateTime = skyDate
      year.href = skyLink
      year.textContent = skyYear + ' 年相册 ↗'
    }

    picture.addEventListener('error', () => { message.hidden = false; picture.hidden = true }, options)
    dialog.addEventListener('click', e => {
      if (e.target === dialog) return dialog.close()
      const action = e.target.closest('[data-sky-action]')?.dataset.skyAction
      if (action === 'close') dialog.close()
      if (action === 'skip') reveal()
      if (action === 'replay') draw()
      if (action === 'back') show(-1)
      if (action === 'next') show(1)
    }, options)
    year.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return
      leaving = true
      dialog.close()
    },options)
    dialog.addEventListener('keydown', e => {
      if (!['ArrowLeft','ArrowRight'].includes(e.key)) return
      e.preventDefault()
      show(e.key === 'ArrowLeft' ? -1 : 1)
    }, options)
    dialog.addEventListener('touchstart', e => { touch = e.touches.length === 1 ? e.touches[0] : null }, { ...options, passive:true })
    dialog.addEventListener('touchcancel', () => { touch = null }, options)
    dialog.addEventListener('touchend', e => {
      if (!touch) return
      const dx = e.changedTouches[0].clientX - touch.clientX
      const dy = e.changedTouches[0].clientY - touch.clientY
      if (Math.abs(dx) > Math.max(55,Math.abs(dy))) show(dx < 0 ? 1 : -1)
      touch = null
    }, { ...options, passive:true })
    reduced.addEventListener('change', () => {
      replay.hidden = reduced.matches
      if (reduced.matches) reveal()
    },options)
    document.addEventListener('pjax:send', () => {
      leaving = true
      dialog.close()
    },options)
    dialog.addEventListener('close', () => {
      clearTimeout(timer)
      state.abort()
      if (!leaving && opener.isConnected) {
        window.scrollTo({top:position,behavior:'instant'})
        opener.focus({ preventScroll:true })
      }
    }, { once:true })
    replay.hidden = reduced.matches
    dialog.showModal()
    show(0)
    draw()
  }

  document.addEventListener('click', event => {
    const opener = event.target.closest('.ae-light-sky')
    if (opener) light(opener)
  })
})()
