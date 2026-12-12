const { chromium, firefox, webkit } = require('playwright-core')

const engine = process.env.BROWSER_ENGINE || 'chromium'
if (!['chromium', 'firefox', 'webkit'].includes(engine)) {
  throw new Error('Use BROWSER_ENGINE=chromium, firefox or webkit')
}

const launch = () => {
  if (engine === 'firefox') return firefox.launch({ headless: true })
  if (engine === 'webkit') return webkit.launch({ headless: true })
  const channel = process.env.BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : 'chrome')
  return chromium.launch({ channel, headless: true })
}

module.exports = { launch, engine }
