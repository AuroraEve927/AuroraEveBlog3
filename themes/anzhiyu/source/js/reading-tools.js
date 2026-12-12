(() => {
  function initIndex() {
    const index = document.querySelector('.ae-reading-index')
    if (!index || index.dataset.active) return
    index.dataset.active = 'true'
    const input = index.querySelector('input')
    const details = index.querySelector('details')
    const links = Array.from(index.querySelectorAll('a'))
    const output = index.querySelector('output')
    const label = output.textContent
    const normalize = text => text.normalize('NFKC').toLowerCase().trim()
    const match = () => {
      const term = normalize(input.value)
      let count = 0
      for (const [i, link] of links.entries()) {
        link.hidden = !normalize(link.textContent).includes(term) && String(i + 1) !== term
        if (!link.hidden) count++
      }
      output.textContent = term ? '找到 ' + count + ' 条' : label
      index.querySelector('.ae-no-hits').hidden = count > 0
      details.open = true
    }
    input.addEventListener('input', match)
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault()
        links.find(a => !a.hidden)?.click()
      } else if (event.key === 'Escape') {
        input.value = ''
        match()
        details.open = false
      }
    })
  }

  // Native hash links remain usable without JS. Explicitly position and
  // focus targets after closing an index and after PJAX replaces a page.
  function jump(hash) {
    let id
    try { id = decodeURIComponent(hash.slice(1)) } catch { return }
    if (!id || id === 'ae-resume') return
    const legacy = { waterfall: '.ae-photo-grid, .ae-notes-list', 'catalog-bar': '.ae-topic-nav', tag:'.ae-topic-grid', 'tag-page-tags':'.ae-topic-grid' }
    const target = document.getElementById(id) || (Object.hasOwn(legacy,id) && document.querySelector(legacy[id]))
    if (!target) return
    target.scrollIntoView({ block: 'start', behavior: 'instant' })
    if (target.matches('h2,h3,h4,h5,h6')) {
      target.tabIndex = -1
      target.focus({preventScroll:true})
    }
  }

  document.addEventListener('click', async event => {
    const action = event.target.closest('a,button,dialog')
    if (!action) return
    if (action.matches('.ae-reading-index a, .ae-reading-paths a[href^="#"], .ae-links a[href^="#"]')) {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return
      event.preventDefault()
      const index = action.closest('details')
      if (index) index.open = false
      if (location.hash !== action.hash) history.pushState(history.state, '', action.hash)
      jump(action.hash)
    }
    if (action.id === 'post-share-url') {
      const status = document.querySelector('.ae-copy-status')
      try {
        await navigator.clipboard.writeText(location.href)
        status.textContent = '链接已复制'
      } catch {
        status.textContent = '请从地址栏复制当前链接'
      }
      setTimeout(() => { status.textContent = '' }, 2600)
    }
    if (action.hasAttribute('data-qr-toggle')) {
      const dialog = document.querySelector('.ae-qr-dialog')
      if (!dialog) return
      if (!dialog.querySelector('#qrcode canvas, #qrcode img')) {
        anzhiyu.qrcodeCreate()
        dialog.querySelector('#qrcode img')?.setAttribute('alt','文章二维码')
      }
      dialog.showModal()
    }
    if (event.target.matches('dialog.ae-qr-dialog')) action.close()
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && document.querySelector('.reward-button[aria-expanded=true]')) {
      anzhiyu.removeRewardMask()
      document.querySelector('.reward-button')?.focus()
    }
  })
  document.addEventListener('DOMContentLoaded', () => {
    initIndex()
    if (location.hash && !document.getElementById(location.hash.slice(1))) jump(location.hash)
  })
  window.addEventListener('hashchange', () => {
    if (['#waterfall','#catalog-bar','#tag','#tag-page-tags'].includes(location.hash)) jump(location.hash)
  })
  document.addEventListener('pjax:complete', () => {
    initIndex()
    const current = location.href
    if (location.hash) requestAnimationFrame(() => requestAnimationFrame(() => {
      if (location.href === current) jump(location.hash)
    }))
  })
})()
