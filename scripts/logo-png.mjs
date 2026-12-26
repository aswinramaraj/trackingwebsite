// Turns the logo drawings into the pictures Blender needs:  node scripts/logo-png.mjs
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chromium' }) })
for (const [name, from, h] of [['pin-colour', 'assets-src/brand/pin-colour.svg', 1024], ['pin-height', 'assets-src/brand/pin-height.svg', 1024], ['logo-dark', 'assets-src/brand/envaahan-dark.svg', 300], ['logo-light', 'public/brand/envaahan.svg', 220], ['mark', 'public/brand/envaahan-mark.svg', 900]]) {
  const svg = readFileSync(from, 'utf8'), [, , w0, h0] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number), w = Math.round((h * w0) / h0)
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${w}px;height:${h}px}</style>${svg}`)
  await page.screenshot({ path: `assets-src/brand/${name}.png`, omitBackground: true })
  await page.close()
}
await browser.close()
