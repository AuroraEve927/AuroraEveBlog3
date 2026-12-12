// Keep just one unfinished article in this browser. Reading works without storage.
(() => {
  const key = 'auroraeve:last-read'
  const inset = 98
  let timer
  let article
  let dirty = false

  function read() {
    try {
      const item = JSON.parse(localStorage.getItem(key))
      if (item && /^\/\d{4}\/\d{2}\/\d{2}\/[^/\\?#]+\/$/.test(item.path) &&
        typeof item.title === 'string' && Number.isFinite(item.progress) &&
        item.progress > 0 && item.progress < 1) return item
    } catch { /* The saved item is unavailable or invalid. */ }
  }
  function save(item) {
    try {
      if (item) localStorage.setItem(key, JSON.stringify(item))
      else localStorage.removeItem(key)
    } catch { /* Private browsing may disable storage. */ }
  }
  function remember() {
    clearTimeout(timer)
    if (!dirty || !article?.isConnected) return
    dirty = false
    const rect = article.getBoundingClientRect()
    const title = article.querySelector('#CrawlerTitle')?.textContent
    if (!title || rect.height < innerHeight * 1.2 || rect.top > 0) return
    const progress = (inset - rect.top) / rect.height
    if (rect.bottom <= innerHeight - 10 || progress >= .97) {
      if (read()?.path === article.dataset.readPath) save(null)
      return
    }
    if (progress < .04) return
    const headings = article.querySelectorAll('h1[id],h2[id],h3[id],h4[id]')
    const section = Array.from(headings).reverse().find(el => el.getBoundingClientRect().top <= inset)
    save({
      title, progress, path: article.dataset.readPath,
      section: section?.id,
      offset: section && inset - section.getBoundingClientRect().top,
      width: article.offsetWidth
    })
  }

  function showBookmark() {
    const bar = document.querySelector('.ae-bookmark')
    if (!bar) return
    const saved = read()
    bar.hidden = !saved
    if (!saved) return
    bar.querySelector('a').href = saved.path + '#ae-resume'
    bar.querySelector('strong').textContent = saved.title
    const percent = Math.round(saved.progress * 100) + '%'
    bar.querySelector('output').textContent = percent
    bar.querySelector('i').style.width = percent
    bar.querySelector('button').onclick = () => { save(null); bar.hidden = true }
  }

  function init() {
    clearTimeout(timer)
    dirty = false
    article = document.querySelector('#post #article-container')
    if (article) article.dataset.readPath = location.pathname
    showBookmark()
    if (!article || location.hash !== '#ae-resume') return
    const saved = read()
    history.replaceState(history.state, '', location.pathname + location.search)
    if (saved?.path !== location.pathname) return
    const target = article
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!target.isConnected) return
      // Prefer the original section after small edits. On a different screen
      // width restore the fraction instead of carrying over a pixel distance.
      const section = saved.section && document.getElementById(saved.section)
      const top = section && target.contains(section) && saved.width === target.offsetWidth && Number.isFinite(saved.offset)
        ? section.getBoundingClientRect().top + saved.offset
        : target.getBoundingClientRect().top + saved.progress * target.offsetHeight
      window.scrollBy({ top: top - inset, behavior: 'instant' })
    }))
  }
  init()
  document.addEventListener('pjax:send', () => { remember(); article = null })
  document.addEventListener('pjax:complete', init)
  window.addEventListener('scroll', () => {
    if (!article) return
    dirty = true
    clearTimeout(timer)
    timer = setTimeout(remember, 180)
  }, { passive: true })
  window.addEventListener('pagehide', remember)
  window.addEventListener('pageshow', event => { if (event.persisted) init() })
  window.addEventListener('storage', event => { if (!event.key || event.key === key) showBookmark() })
})()
