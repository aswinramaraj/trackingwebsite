// Browser checks: errors, overflow, headings, links and axe accessibility rules on every page.
//   BASE=http://localhost:4310 node scripts/check-site.mjs [screenshotDir]
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4310', dir = process.argv[2]
const pages = ['/', '/vehicle-tracking', '/fleet-management', '/platform', '/devices', '/how-it-works', '/industries', '/pricing', '/about', '/contact']
const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8')
const browser = await chromium.launch({ ...(process.env.CHROME && { executablePath: process.env.CHROME }) })
let bad = 0
const links = new Set()
async function check(path, [name, width, height]) {
  // 3D is off here: this covers the no-WebGL / reduced-motion version of each page
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: width < 800 })
  const page = await ctx.newPage(), problems = []
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text().slice(0, 200)))
  page.on('pageerror', (e) => problems.push(e.message.slice(0, 200)))
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`))
  await page.goto(base + path, { waitUntil: 'load' })
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 90)) } scrollTo(0, 0) })
  await page.waitForTimeout(700)
  const info = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, h1: document.querySelectorAll('h1').length, title: document.title, desc: !!document.querySelector('meta[name=description]')?.content, links: [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')) }))
  info.links.forEach((l) => links.add(l))
  if (info.over > 0) problems.push(`overflows by ${info.over}px`)
  if (info.h1 !== 1) problems.push(`${info.h1} h1 elements`)
  if (!info.desc) problems.push('no description')
  await page.evaluate(axe)
  const res = await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }))
  for (const v of res.violations) problems.push(`axe ${v.id}: ${v.nodes.length}x ${v.nodes[0].html.slice(0, 140)} | ${v.nodes[0].any[0]?.message ?? ''}`)
  if (dir) await page.screenshot({ path: `${dir}/${name}${path.replaceAll('/', '_')}.png`, fullPage: true })
  console.log(problems.length ? 'FAIL' : 'ok  ', name, path, '|', info.title); problems.forEach((p) => console.log('      ', p)); bad += problems.length
  await ctx.close()
}
const jobs = pages.flatMap((p) => [['desktop', 1440, 900], ['tablet', 820, 1100], ['mobile', 390, 844]].map((v) => [p, v]))
await Promise.all([0, 1, 2].map(async () => { for (let j; (j = jobs.shift()); ) await check(...j) }))
for (const l of links) { const s = (await fetch(base + l)).status; if (s !== 200) { bad++; console.log('BROKEN LINK', l, s) } }
console.log(bad ? `${bad} problems` : 'all pages pass', `| ${links.size} internal links checked`)
await browser.close()
process.exitCode = bad ? 1 : 0
