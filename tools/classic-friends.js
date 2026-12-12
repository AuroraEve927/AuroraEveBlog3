// The archived build has no friend-feed API. Keep its existing dice control
// functional without requesting "nullrandompost" or inventing a blog post.
window.fetchRandomPost = function () {
  const slot = document.getElementById('random-post')
  if (!slot) return
  const choices = Array.from(document.querySelectorAll('#page a.cf-friends-link[href]'))
    .filter(a => /^https?:$/.test(a.protocol) && a.href !== slot.querySelector('a')?.href)
  const friend = choices[Math.floor(Math.random() * choices.length)]
  const link = document.createElement('a')
  link.href = friend?.href || '/classic/link/'
  link.textContent = friend?.title || '去友人帐看看'
  if (friend) { link.target = '_blank'; link.rel = 'noopener noreferrer' }
  slot.replaceChildren('暂无最新动态，', link)
}
