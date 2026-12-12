// Use a full navigation between versions so CSS, scripts and PJAX state never mix.
document.addEventListener('click', event => {
  const link = event.target.closest('a.version-link[data-version]')
  if (!link) return
  const target = new URL(link.href)
  target.search = location.search
  target.hash = location.hash
  link.href = target.href
}, true)
