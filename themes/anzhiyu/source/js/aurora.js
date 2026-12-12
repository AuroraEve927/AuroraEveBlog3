// The header and article grid are replaced on PJAX visits. Bind only once.
(() => {
  function showSlide(section, target) {
    const slides = section.querySelectorAll('.ae-slide')
    const index = (target + slides.length) % slides.length
    slides.forEach((slide, i) => { slide.hidden = i !== index })
    section.querySelectorAll('[data-slide]').forEach((button, i) => {
      button.setAttribute('aria-pressed', i === index)
    })
  }

  function advance(section, step) {
    const current = section.querySelector('[aria-pressed=true]')
    showSlide(section, Number(current.dataset.slide) + step)
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('button')
    if (!button) return
    if (button.hasAttribute('data-random-post')) window.toRandomPost?.()
    if (button.hasAttribute('data-brief-next')) {
      const lines = button.closest('.ae-brief').querySelectorAll('.ae-brief-lines a')
      const next = (Array.from(lines).findIndex(line => !line.hidden) + 1) % lines.length
      lines.forEach((line, index) => { line.hidden = index !== next })
    }
    const section = button.closest('.ae-feature')
    if (!section) return
    if (button.hasAttribute('data-step')) advance(section, Number(button.dataset.step))
    if (button.hasAttribute('data-slide')) showSlide(section, Number(button.dataset.slide))
  })

  document.addEventListener('keydown', event => {
    if (event.target.matches('label[for="center-console"]') && ['Enter', ' '].includes(event.key)) {
      event.preventDefault()
      event.target.click()
    }
    const section = event.target.closest('.ae-feature')
    if (!section || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    advance(section, event.key === 'ArrowRight' ? 1 : -1)
    if (event.target.closest('.ae-slide')) section.querySelector('.ae-slide:not([hidden])').focus()
  })

  let touch
  document.addEventListener('touchstart', event => {
    touch = event.touches.length === 1 && event.target.closest('.ae-feature') && event.touches[0]
  }, { passive: true })
  document.addEventListener('touchcancel', () => { touch = null }, { passive: true })
  document.addEventListener('touchend', event => {
    if (!touch) return
    const dx = event.changedTouches[0].clientX - touch.clientX
    const dy = event.changedTouches[0].clientY - touch.clientY
    touch = null
    const section = event.target.closest('.ae-feature')
    if (section && Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)) advance(section, dx < 0 ? 1 : -1)
  }, { passive: true })
})()

// The console is replaced along with the header on each PJAX navigation.
;(() => {
  function installConsole() {
    const panel = document.getElementById('console')
    if (!panel || panel.dataset.hooked) return
    panel.dataset.hooked = 'true'
    const label = document.querySelector('label[for="center-console"]')
    const active = () => panel.classList.contains('show') || panel.classList.contains('reward-show')
    const controller = new AbortController()
    let opener
    const changes = new MutationObserver(() => {
      const open = active()
      label?.setAttribute('aria-expanded', open)
      if (open) {
        opener = panel.classList.contains('reward-show') ? document.getElementById('TA-con') : label
        panel.querySelector('.ae-console-close')?.focus({ preventScroll: true })
      } else opener?.focus({ preventScroll: true })
    })
    changes.observe(panel, { attributes:true, attributeFilter:['class'] })
    document.addEventListener('keydown', event => {
      if (!active()) return
      if (event.key === 'Escape') {
        event.preventDefault()
        anzhiyu.hideConsole()
      } else if (event.key === 'Tab') {
        const links = Array.from(panel.querySelectorAll('button, a[href], [tabindex="0"]'))
          .filter(el => el.offsetWidth && el.offsetHeight && getComputedStyle(el).visibility !== 'hidden')
        const last = links[links.length - 1]
        if (!panel.contains(event.target) || event.target === (event.shiftKey ? links[0] : last)) {
          event.preventDefault()
          ;(event.shiftKey ? last : links[0])?.focus()
        }
      } else if (['Enter',' '].includes(event.key) && event.target.matches('#console a[role=button]')) {
        event.preventDefault()
        event.target.click()
      }
    }, {signal:controller.signal})
    document.addEventListener('pjax:send', () => {
      controller.abort()
      changes.disconnect()
    }, {once:true})
  }
  document.addEventListener('DOMContentLoaded', installConsole)
  document.addEventListener('pjax:complete', installConsole)
})()
