(() => {
  const viewer = document.getElementById('ae-gallery')
  if (!viewer) return
  const frames = Array.from(viewer.querySelectorAll('[data-frame]'))
  const strip = viewer.querySelector('.ae-strip')
  const photo = viewer.querySelector('.ae-negative img')
  const year = frame => frame.dataset.date.slice(0, 4)
  const number = n => String(n).padStart(2, '0')
  let index = 0, opener, scrollPosition

  function show(next) {
    index = (next + frames.length) % frames.length
    const frame = frames[index]
    const title = frame.getAttribute('aria-label')
    const date = frame.dataset.date
    photo.src = frame.querySelector('img').dataset.photo
    photo.alt = title
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      photo.animate([{ opacity: .5 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' })
    }
    viewer.querySelector('.ae-frame-title').textContent = title
    viewer.querySelector('time').dateTime = date
    viewer.querySelector('time').textContent = date.replaceAll('-', '.')
    viewer.querySelector('output').textContent = number(index + 1) + ' / ' + number(frames.length)
    viewer.querySelectorAll('[data-year]').forEach(button => {
      button.setAttribute('aria-pressed', button.dataset.year === year(frame))
    })
    frames.forEach(button => button.setAttribute('aria-pressed', button === frame))
    strip.scrollLeft += frame.getBoundingClientRect().left - strip.getBoundingClientRect().left -
      (strip.clientWidth - frame.clientWidth) / 2
    const more = viewer.querySelector('.ae-yearbook')
    more.href = '/' + year(frame) + 'Yearbook/'
    more.querySelector('span').textContent = year(frame) + ' 年度相册'
  }

  document.addEventListener('click', event => {
    const trigger = event.target.closest('.ae-open-gallery')
    if (!trigger || viewer.open) return
    opener = trigger
    scrollPosition = window.scrollY
    // Keep all thumbnails off the initial request path.
    strip.querySelectorAll('img:not([src])').forEach(img => { img.src = img.dataset.photo })
    document.documentElement.classList.add('ae-viewing')
    viewer.showModal()
    show(index)
  })
  viewer.addEventListener('click', event => {
    if (event.target.closest('.ae-yearbook')) opener = null
    if (event.target === viewer || event.target.closest('.ae-filmclose, .ae-yearbook')) viewer.close()
    const button = event.target.closest('button')
    if (!button) return
    if (button.dataset.year) show(frames.findIndex(frame => year(frame) === button.dataset.year))
    if (button.dataset.move) show(index + Number(button.dataset.move))
    if (button.dataset.frame) show(Number(button.dataset.frame))
  })
  viewer.addEventListener('keydown', event => {
    if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault()
      show(index + (event.key === 'ArrowLeft' ? -1 : 1))
    }
  })
  const figure = viewer.querySelector('figure')
  let start
  figure.addEventListener('touchstart', event => { start = event.touches.length === 1 ? event.touches[0] : null }, { passive: true })
  figure.addEventListener('touchcancel', () => { start = null }, { passive: true })
  figure.addEventListener('touchend', event => {
    if (!start) return
    const dx = event.changedTouches[0].clientX - start.clientX
    const dy = event.changedTouches[0].clientY - start.clientY
    if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)) show(index + (dx < 0 ? 1 : -1))
    start = null
  }, { passive: true })
  viewer.addEventListener('close', () => {
    if (viewer.open) return
    document.documentElement.classList.remove('ae-viewing')
    start = null
    // Tapping a button does not always focus it before showModal().
    if (opener?.isConnected) {
      window.scrollTo({ top: scrollPosition, behavior: 'instant' })
      opener.focus({ preventScroll: true })
    }
    opener = null
  })
  document.addEventListener('pjax:send', () => {
    opener = null
    if (viewer.open) viewer.close()
  })
})()
