// These handlers survive PJAX. All content comes from the current page.
(() => {
  const fallback = image => {
    if (image.dataset.coverFallback) {
      const fallback = image.dataset.coverFallback
      delete image.dataset.coverFallback
      image.removeAttribute('srcset')
      image.src = fallback
    } else if (image.closest('.ae-friend-icon')) {
      image.remove()
    } else if (image.matches('.ae-illustration,.ae-photo img')) {
      const link = image.closest('a')
      if (!link || link.dataset.failed) return
      link.dataset.failed = 'true'
      link.removeAttribute('data-fancybox')
      link.setAttribute('target', '_blank')
      link.setAttribute('rel', 'noopener')
      link.setAttribute('aria-label', '在原站打开' + image.alt)
      const label = document.createElement('span')
      label.className = 'ae-image-error'
      label.textContent = image.alt + ' · 暂无预览，打开原图 ↗'
      link.append(label)
    }
  }

  function examine() {
    // Some keyboard modes skip ordinary links when moving between controls.
    // Include the links in navigation groups at their natural DOM position.
    const groups = [
      '#sidebar-menus', '#card-toc', '.ae-menu', '.ae-topic-nav', '.ae-topic-grid',
      '.ae-categories', '.ae-book-nav', '.ae-periods', '.ae-links', '.ae-reading-paths',
      '#pagination', '#ae-section-list'
    ]
    document.querySelectorAll(':is(' + groups.join(',') + ') a[href]:not([tabindex])')
      .forEach(link => { link.tabIndex = 0 })
    document.querySelectorAll('[data-cover-fallback], .ae-friend-icon img, .ae-illustration, .ae-photo img').forEach(image => {
      if (image.complete && !image.naturalWidth) fallback(image)
    })
  }

  document.addEventListener('error', event => {
    if (event.target instanceof HTMLImageElement) fallback(event.target)
  }, true)
  // Native tabbing can leave a focused link partly clipped at either
  // edge of a horizontally scrollable list. Only move the list itself.
  document.addEventListener('focusin', event => {
    const link = event.target.closest('a')
    const rail = link?.closest('.ae-topic-scroll,.ae-category-list')
    if (!rail || link.matches(':active')) return
    const item = link.getBoundingClientRect()
    const viewport = rail.getBoundingClientRect()
    const left = item.left - viewport.left
    const right = item.right - viewport.right
    if (left < 0 || right > 0) {
      rail.scrollBy({ left: left < 0 ? Math.floor(left) - 3 : Math.ceil(right) + 3, behavior: 'instant' })
    }
  })
  document.addEventListener('DOMContentLoaded', examine)
  document.addEventListener('pjax:complete', examine)
  document.addEventListener('click', event => {
    const request = event.target.closest('[data-reply-text], [data-friend-request], [data-open-comment]')
    if (request) {
      const section = document.getElementById('post-comment')
      if (!section) return
      event.preventDefault()
      section.scrollIntoView({ block: 'start' })
      section.dispatchEvent(new CustomEvent('ae:comment', {
        detail: { friend: request.hasAttribute('data-friend-request'), quote: request.dataset.replyText }
      }))
    }
    const visit = event.target.closest('.ae-visit .random-post-start')
    if (visit) {
      const links = Array.from(visit.closest('.ae-visit').querySelectorAll('.ae-neighbor'))
      const others = links.filter(a => a.hidden)
      const next = others[Math.floor(Math.random() * others.length)]
      if (next) links.forEach(a => { a.hidden = a !== next })
    }
  })
})()

// A page switch replaces every control in the directory. Keep references
// inside the page so that typing after PJAX can never filter the old one.
;(() => {
  function setup() {
    const view = document.querySelector('[data-directory]')
    if (!view || view.dataset.ready) return
    view.dataset.ready = 'true'
    const field = view.querySelector('input[type="search"]')
    const select = view.querySelector('select')
    const status = view.querySelector('output')
    const choices = [...view.querySelectorAll('[data-filter]')]
    const groups = [...view.querySelectorAll('[data-group]')]
    const normalize = value => value.normalize('NFKC').toLocaleLowerCase().trim()
    let category = ''
    function filter() {
      const query = normalize(field.value)
      const terms = query.split(/\s+/).filter(Boolean)
      let matches = 0
      for (const area of groups) {
        let hits = 0
        let topic = ''
        const included = !category || area.dataset.group === category
        for (const row of area.children) {
          if (row.matches('.ae-group-name,h3:not([data-entry])')) topic = row.textContent
          const items = row.matches('[data-entry]') ? [row] : Array.from(row.querySelectorAll('[data-entry]'))
          for (const item of items) {
            const name = normalize([area.dataset.group, topic, item.textContent, item.getAttribute('href') || ''].join(' '))
            const show = included && terms.every(word => name.includes(word))
            item.hidden = !show
            if (show) hits++
          }
          if (items.length) row.hidden = items.every(item => item.hidden)
        }
        for (const label of area.querySelectorAll('.ae-group-name,h3:not([data-entry])')) {
          label.hidden = !!label.nextElementSibling?.hidden
        }
        area.hidden = !hits
        matches += hits
      }
      status.textContent = query || category ? '匹配 ' + matches + ' 条' : status.dataset.summary
      view.querySelector('.ae-no-hits').hidden = matches > 0
      choices.forEach(b => b.setAttribute('aria-pressed', b.dataset.filter === category))
    }
    function clear() {
      field.value = ''
      category = ''
      if (select) select.value = ''
      filter()
    }
    view.querySelector('[data-clear]').addEventListener('click', () => { clear(); field.focus() })
    field.addEventListener('input', filter)
    field.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); clear() }
    })
    select?.addEventListener('change', () => { category = select.value; filter() })
    choices.forEach(b => b.addEventListener('click', () => { category = b.dataset.filter; filter() }))
    document.querySelector('#card-toc')?.addEventListener('click', e => {
      if (e.target.closest('a.toc-link') && (field.value || category)) clear()
    }, true)
    filter()
  }
  document.addEventListener('DOMContentLoaded', setup)
  document.addEventListener('pjax:complete', setup)
})()

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-copy-value]')
  if (!button) return
  try {
    await navigator.clipboard.writeText(button.dataset.copyValue)
    button.textContent = '已复制'
  } catch {
    const selection = window.getSelection()
    selection.selectAllChildren(button.closest('article').querySelector('h3'))
    button.textContent = '请手动复制'
  }
  setTimeout(() => { button.textContent = '复制名称' }, 1800)
})
