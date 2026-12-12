// Keep Blog3's search layout and original XML, including the historical URLs.
// Render queries as text so punctuation and angle brackets work like any word.
(() => {
  const panel = document.querySelector('#local-search .search-dialog')
  if (!panel) return
  const mask = document.getElementById('search-mask')
  const input = panel.querySelector('input')
  const results = document.getElementById('local-search-results')
  const loading = document.getElementById('loading-database')
  const status = document.getElementById('loading-status')
  let entries, pending = false, opened = false

  function append(parent, tag, cls, text) {
    const node = document.createElement(tag)
    node.className = cls
    if (text) node.textContent = text
    parent.append(node)
    return node
  }

  function render() {
    results.replaceChildren()
    if (!entries) return
    const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (!terms.length) { status.textContent = ''; return }
    const pattern = new RegExp(terms.map(t => t.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&')).join('|'), 'gi')
    const list = append(results, 'div', 'search-result-list')
    const highlight = (element, value) => {
      let start = 0
      for (const hit of value.matchAll(pattern)) {
        element.append(value.slice(start, hit.index))
        append(element, 'span', 'search-keyword', hit[0])
        start = hit.index + hit[0].length
      }
      element.append(value.slice(start))
    }
    for (const post of entries) {
      if (!terms.every(term => post.text.includes(term))) continue
      const row = append(list, 'div', 'local-search__hit-item')
      const body = append(row, 'div', 'search-right')
      body.style.width = '100%'
      const link = append(body, 'a', 'search-result-title')
      link.href = post.url
      highlight(link, post.title)
      const from = Math.max(0, post.content.toLowerCase().indexOf(terms[0]) - 30)
      const snippet = append(body, 'p', 'search-result')
      snippet.addEventListener('click', () => link.click())
      highlight(snippet, (from ? '…' : '') + post.content.slice(from, from + 130))
      if (post.tags.length) {
        const tags = append(body, 'div', 'search-result-tags')
        for (const tag of post.tags) {
          const a = append(tags, 'a', 'tag-list', '#' + tag)
          a.href = '/classic/tags/' + encodeURIComponent(tag) + '/'
        }
      }
    }
    const count = list.childElementCount
    status.textContent = count ? '找到 ' + count + ' 篇文章' : ''
    if (!count) append(list, 'div', '', '没有找到相关文章').id = 'local-search__hits-empty'
    window.pjax?.refresh(list)
  }

  async function load() {
    if (entries || pending) return
    pending = true
    try {
      const response = await fetch('/classic/search.xml')
      if (!response.ok) throw Error('Missing index')
      const xml = new DOMParser().parseFromString(await response.text(), 'application/xml')
      if (xml.querySelector('parsererror')) throw Error('Invalid index')
      entries = Array.from(xml.querySelectorAll('entry'), item => {
        const text = name => item.querySelector(name)?.textContent || ''
        const title = text('title')
        const content = text('content').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
        const tags = Array.from(item.querySelectorAll('tag'), tag => tag.textContent)
        return { title, content, tags, url: text('url'), text: [title, content, ...tags].join(' ').toLowerCase() }
      }).filter(post => post.url.startsWith('/classic/'))
      loading.nextElementSibling.style.display = 'block'
      loading.remove()
      if (opened) input.focus()
      render()
    } catch {
      loading.textContent = '搜索索引加载失败，请重新打开搜索。'
    } finally {
      pending = false
    }
  }

  function close() {
    if (!opened) return
    opened = false
    document.body.style.overflow = ''
    anzhiyu.animateOut(panel, 'search_close .4s')
    anzhiyu.animateOut(mask, 'to_hide .4s')
  }

  document.addEventListener('click', event => {
    if (event.target === mask || event.target.closest('#local-search .search-close-button, #local-search-results a')) close()
    if (!event.target.closest('#search-button > .search, #menu-search') || opened) return
    event.preventDefault()
    opened = true
    document.body.style.overflow = 'hidden'
    anzhiyu.animateIn(mask, 'to_show .35s')
    anzhiyu.animateIn(panel, 'titleScale .35s')
    load()
    input.focus()
  })
  document.addEventListener('keydown', event => { if (event.key === 'Escape') close() })
  document.addEventListener('pjax:send', close)
  input.maxLength = 100
  input.addEventListener('input', render)
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) results.querySelector('a')?.click()
  })
})()
