// Renders the site's still images from its own 3D scenes.
//   npm run build && npx next start -p 4310 &   then   node scripts/capture-stills.mjs [outDir]
import { chromium } from 'playwright'
const out = process.argv[2] ?? 'public/images', base = process.env.BASE ?? 'http://localhost:4310'
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chromium' }), args: ['--enable-gpu', '--use-angle=gl', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 300)))
page.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 400)))
await page.goto(`${base}/?3d=on`, { waitUntil: 'load' })
console.log('gpu:', await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const i = g?.getExtension('WEBGL_debug_renderer_info'); return i ? g.getParameter(i.UNMASKED_RENDERER_WEBGL) : null }))
await page.waitForSelector('canvas', { timeout: 20000 })
await page.waitForTimeout(2500)
await page.addStyleTag({ content: 'section span,header,h1,h2,h3,p,a,li,section>div[aria-hidden],canvas~div{visibility:hidden!important}' })
// [act, share of the act]. Act 2 shares follow src/components/3d/story.ts: 0.28 truck running, 0.91 truck marked; act 3: 0.4 network from above; act 4: the command centre.
// hero, side and departure (used on other pages) come from an earlier cut of the film and are not regenerated.
const shots = { earth: [1, 0], 'gap-journey': [2, 0.277], 'gap-signal': [2, 0.91], network: [3, 0.395], 'command-centre': [4, 0.54] }
for (const [name, p] of Object.entries(shots)) {
  await page.evaluate(([act, p]) => {
    const at = [0, ...document.querySelector('[data-acts]').dataset.acts.split(',').map(Number)]
    scrollTo(0, at[act - 1] + p * (at[act] - at[act - 1]))
  }, p)
  await page.waitForTimeout(name === 'network' ? 4000 : 2200)
  await page.screenshot({ path: `${out}/${name}.png` })
  console.log(name)
}
if (process.argv.includes('--tracker')) {
  await page.goto(`${base}/devices?3d=on`)
  await page.addStyleTag({ content: 'header,.label-type{visibility:hidden!important}' })
  await page.locator('ol').first().scrollIntoViewIfNeeded()
  await page.waitForSelector('canvas'); await page.waitForTimeout(3000)
  await page.locator('canvas').screenshot({ path: `${out}/tracker.png` })
}
await browser.close()
