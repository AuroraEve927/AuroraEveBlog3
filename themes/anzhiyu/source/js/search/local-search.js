(() => {
  const dialog = document.getElementById('local-search')
  const panel = dialog.querySelector('.ae-search-panel')
  const input = panel.querySelector('input')
  const results = panel.querySelector('#local-search-results')
  const status = panel.querySelector('#loading-status')
  const suggestions = panel.querySelector('.ae-suggestions')
  const retry = panel.querySelector('[data-retry]')
  const key = panel.querySelector('#time-key')
  const retro = dialog.querySelector('#time-search')
  const retroInput = retro.querySelector('input')
  const retroResults = retro.querySelector('#retro-results')
  const retroStatus = retro.querySelector('#retro-status')
  const warp = dialog.querySelector('.time-warp')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let index, pending, transition, opener
  let failed = false

  function isSecret(value) {
    const query = value.normalize('NFKC').toLowerCase().replace(/[\s:·-]/g, '')
    return /^(?:(?:塞尔达|塞爾達)(?:传说|傳說)?(?:时之笛|時之笛|旷野之息|王国之泪)?|(?:thelegendof)?zelda(?:ocarinaoftime)?|时之笛|時之笛|ocarinaoftime)$/.test(query)
  }

  // Reuse the in-flight load and render only the latest query.
  async function loadIndex() {
    if (index || pending) return
    failed = false
    pending = fetch(GLOBAL_CONFIG.localSearch.path)
    render()
    try {
      const response = await pending
      if (!response.ok) throw new Error('Index unavailable')
      const entries = await response.json()
      index = entries.filter(entry => /^\/(?![\/\\])/.test(entry.url)).map(entry => ({
        ...entry,
        heading: entry.title.toLowerCase(),
        labels: [...entry.tags, ...entry.categories].join(' ').toLowerCase(),
        body: entry.content.toLowerCase()
      }))
    } catch {
      failed = true
    } finally {
      pending = null
      render()
    }
  }

  function matching(terms, vintage) {
    const source = vintage ? index.filter(entry => entry.archived) : index
    if (!terms.length) return vintage ? source.reverse() : source.slice(0, 3)
    const matches = []
    for (const entry of source) {
      let score = 0
      for (const term of terms) {
        if (entry.heading === term) score += 8
        else if (entry.heading.includes(term)) score += 4
        else if (entry.labels.includes(term)) score += 2
        else if (entry.body.includes(term)) score++
        else { score = 0; break }
      }
      if (score) matches.push({ entry, score })
    }
    if (vintage) matches.reverse()
    else matches.sort((a, b) => b.score - a.score)
    return matches.map(match => match.entry)
  }

  function highlight(node, value, pattern) {
    if (!pattern) {
      node.textContent = value
      return
    }
    let start = 0
    for (const match of value.matchAll(pattern)) {
      const mark = document.createElement('mark')
      mark.textContent = match[0]
      node.append(value.slice(start, match.index), mark)
      start = match.index + match[0].length
    }
    node.append(value.slice(start))
  }

  function render() {
    if (!dialog.open) return
    const vintage = !retro.hidden
    const query = (vintage ? retroInput : input).value.trim()
    const output = vintage ? retroResults : results
    const message = vintage ? retroStatus : status
    const secret = !vintage && isSecret(query)
    const terms = [...new Set(query.toLowerCase().split(/\s+/).filter(Boolean))]
    key.hidden = !secret
    suggestions.hidden = Boolean(query)
    retry.hidden = !failed
    output.replaceChildren()
    output.scrollTop = 0
    if (!index) {
      message.textContent = failed ? '文章索引加载失败，请检查网络后重试。' : '正在读取文章…'
      return
    }
    const hits = matching(terms, vintage)
    if (!terms.length) message.textContent = vintage ? '最早的文章 · 共 ' + hits.length + ' 篇' : '最近发布'
    else if (hits.length) message.textContent = '找到 ' + hits.length + ' 篇文章'
    else message.textContent = secret ? '没有找到文章，不过你发现了一个彩蛋。' : '没有找到相关文章，换个关键词试试。'

    // Treat input as literal text. Never interpolate matches or article text into HTML.
    const escaped = terms.map(word => word.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'))
    const pattern = terms.length ? new RegExp(escaped.sort((a, b) => b.length - a.length).join('|'), 'gi') : null
    const fragment = document.createDocumentFragment()
    for (const entry of hits) {
      const link = document.createElement('a')
      link.className = 'ae-hit'
      link.href = (vintage ? '/classic' : '') + entry.url
      if (vintage) {
        link.setAttribute('data-version', '')
        link.setAttribute('data-no-instant', '')
      }
      const title = document.createElement('strong')
      const info = document.createElement('small')
      const snippet = document.createElement('span')
      highlight(title, entry.title, pattern)
      const labels = [...new Set([...entry.tags, ...entry.categories])].slice(0, 3)
      info.textContent = [entry.date, ...labels].join(' · ')
      const first = terms.map(term => entry.body.indexOf(term)).find(i => i >= 0) || 0
      const from = Math.max(first - 24, 0)
      const end = from + (vintage ? 82 : 98)
      const body = (from ? '…' : '') + entry.content.slice(from, end) + (entry.content.length > end ? '…' : '')
      highlight(snippet, body, pattern)
      link.append(title, info)
      if (query || vintage) link.append(snippet)
      fragment.append(link)
    }
    output.append(fragment)
    if (!vintage) window.pjax?.refresh(output)
  }

  // A quiet, original four-note chime, synthesized only after user activation.
  function chime() {
    if (reducedMotion.matches || !window.AudioContext) return
    const audio = new AudioContext()
    const notes = [659.25, 493.88, 587.33, 392]
    notes.forEach((frequency, i) => {
      const voice = audio.createOscillator()
      const volume = audio.createGain()
      const start = audio.currentTime + i * 0.12
      voice.type = 'triangle'
      voice.frequency.value = frequency
      volume.gain.setValueAtTime(0, start)
      volume.gain.linearRampToValueAtTime(.056, start + .012)
      volume.gain.exponentialRampToValueAtTime(.0001, start + .45)
      voice.connect(volume).connect(audio.destination)
      voice.start(start)
      voice.stop(start + .46)
      if (i === notes.length - 1) voice.onended = () => audio.close()
    })
  }

  function showPresent() {
    clearTimeout(transition)
    warp.hidden = true
    retro.hidden = true
    panel.hidden = false
    dialog.classList.remove('is-retro')
    render()
    input.focus()
    input.select()
  }

  function travel() {
    if (key.hidden || !warp.hidden) return
    warp.hidden = false
    try { chime() } catch { /* Sound is optional. */ }
    transition = setTimeout(() => {
      warp.hidden = true
      panel.hidden = true
      retro.hidden = false
      dialog.classList.add('is-retro')
      retroInput.value = ''
      render()
      retro.querySelector('[data-present]').focus()
    }, reducedMotion.matches ? 0 : 900)
  }

  function openSearch(source) {
    if (dialog.open) return
    opener = source
    dialog.showModal()
    document.documentElement.classList.add('search-open')
    showPresent()
    loadIndex()
  }

  document.addEventListener('click', event => {
    const source = event.target.closest('#search-button .search, #menu-search')
    if (!source) return
    event.preventDefault()
    openSearch(source)
  })
  document.addEventListener('keydown', event => {
    if (event.isComposing || event.defaultPrevented || event.altKey || event.shiftKey || dialog.open) return
    if (event.target.closest('input,textarea,select,[contenteditable="true"],dialog')) return
    if (document.querySelector('#sidebar-menus.open, #console.show, #console.reward-show')) return
    const command = event.ctrlKey || event.metaKey
    if ((!command && event.key === '/') || (command && event.key.toLowerCase() === 'k')) {
      event.preventDefault()
      openSearch(document.activeElement)
    }
  })
  dialog.addEventListener('click', event => {
    const target = event.target
    if (target === dialog || target.closest('.search-close-button')) dialog.close()
    if (target.closest('[data-present]')) showPresent()
    const suggestion = target.closest('[data-query]')
    if (suggestion) {
      input.value = suggestion.dataset.query
      input.focus()
      render()
    }
    if (target.closest('.ae-hit') && !event.ctrlKey && !event.metaKey) dialog.close()
  })
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('search-open')
    clearTimeout(transition)
    input.value = ''
    if (opener?.isConnected) opener.focus({ preventScroll: true })
  })
  dialog.addEventListener('cancel', event => {
    if (!retro.hidden || !warp.hidden) {
      event.preventDefault()
      showPresent()
    }
  })
  input.addEventListener('input', render)
  input.addEventListener('keydown', event => {
    if (event.isComposing || event.key !== 'Enter') return
    event.preventDefault()
    if (!key.hidden) travel()
    else results.querySelector('a')?.click()
  })
  retro.querySelector('form').addEventListener('submit', event => {
    event.preventDefault()
    render()
  })
  retroInput.addEventListener('search', render)
  key.addEventListener('click', travel)
  retry.addEventListener('click', loadIndex)
  document.addEventListener('pjax:send', () => { if (dialog.open) dialog.close() })
  if (GLOBAL_CONFIG.localSearch.preload) loadIndex()
})()
