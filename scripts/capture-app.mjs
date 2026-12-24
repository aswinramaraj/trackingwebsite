// Photographs the real FleetIndia web app (../tracker-app/web) filled with DEMONSTRATION data.
//   node scripts/capture-app.mjs [outDir]
// The app is copied to a temporary folder and built there; the app's own folder is only read.
// Every API call is answered here, so no backend, account or customer data is involved.
import { execFileSync, spawn } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stripTypeScriptTypes } from 'node:module'
import { chromium } from 'playwright'

const out = process.argv[2] ?? 'public/images', PORT = 4391
const src = new URL('../../tracker-app/web', import.meta.url).pathname
const dir = process.env.APP_COPY ?? mkdtempSync(join(tmpdir(), 'fleetindia-app-'))
if (!existsSync(join(dir, 'dist'))) {
  cpSync(src, dir, { recursive: true, filter: (p) => !/\/\.env/.test(p) })
  execFileSync('npx', ['vite', 'build'], { cwd: dir, stdio: 'ignore' })
}

// demo fleet shared with the rest of this site
const routes = JSON.parse(readFileSync('src/lib/demo/routes.json', 'utf8'))
const code = stripTypeScriptTypes(readFileSync('src/lib/demo/fleet.ts', 'utf8')).replace(/^import .*$/m, 'const routesJson = globalThis.__routes')
globalThis.__routes = routes
const { vehicles, alerts, week } = await import(`data:text/javascript,${encodeURIComponent(code)}`)
const now = Date.now(), iso = (ms) => new Date(ms).toISOString(), DAY = 864e5
const localDay = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(ms)
const devices = vehicles.map((v, i) => {
  const line = routes[v.route].coordinates, k = Math.floor(v.at * (line.length - 1)), [lon, lat] = line[k], offline = v.status === 'offline'
  const driver = { id: `d${i}`, name: v.driver, phone: null, licenceNo: null, licenceExpiry: null, avatar: null, photoUrl: null }
  return {
    id: v.id, name: v.name, icon: v.kind.toLowerCase(), registrationNumber: v.plate, color: null, mainDriver: driver, backupDriver: null, driverName: v.driver,
    model: 'GT06N', imei: '000000000000000', status: 'active', role: 'owner', notify: true, speedLimitKmh: 60, timezone: 'Asia/Kolkata', todayKm: v.todayKm,
    serviceDue: localDay(now + v.serviceDays * DAY),
    live: { lat, lon, speed: v.speed, heading: 60, satellites: v.satellites, gpsTime: iso(now - (offline ? 3 * 36e5 : 5e3)), ignition: v.ignition, externalPower: true, batteryLevel: 6, batteryPercent: v.batteryPercent, gsmSignal: v.gsmSignal, lastSeenAt: iso(now - (offline ? 3 * 36e5 : 5e3)), online: !offline },
  }
})
const TYPES = { Offline: 'offline', Overspeed: 'overspeed', Geofence: 'geofence_enter', 'Ignition off': 'ignition_off' }
const events = alerts.map((a, i) => ({ id: a.id, deviceId: a.vehicle, deviceName: vehicles.find((v) => v.id === a.vehicle).plate, type: a.text.startsWith('Left') ? 'geofence_exit' : TYPES[a.type], time: iso(now - (i + 1) * 17 * 6e4), lat: null, lon: null, details: { geofenceName: 'City depot', name: 'City depot', speed: 63, limit: 60 } }))
const total = vehicles.reduce((a, v) => a + v.todayKm, 0)
const daily = (id) => {
  const v = vehicles.find((x) => x.id === id), share = (v.todayKm || 40) / (total + 40)
  const days = week.map((w, i) => ({ day: localDay(now - (6 - i) * DAY), distanceKm: i === 6 ? v.todayKm : +(w.km * share).toFixed(1), maxSpeed: 52 + ((i * 3 + id.charCodeAt(1)) % 11), drivingS: Math.round(w.km * share * 92), idleS: 600 + i * 90, trips: i === 6 ? v.trips : 3 + (i % 3) }))
  return { days, total: days.reduce((a, d) => ({ distanceKm: +(a.distanceKm + d.distanceKm).toFixed(1), drivingS: a.drivingS + d.drivingS, idleS: a.idleS + d.idleS, trips: a.trips + d.trips, maxSpeed: Math.max(a.maxSpeed, d.maxSpeed) }), { distanceKm: 0, drivingS: 0, idleS: 0, trips: 0, maxSpeed: 0 }) }
}
const user = { id: 'demo', name: 'Demo', email: 'demo@example.com', emailVerified: true, avatar: null }
function answer(path) {
  if (path === '/auth/refresh') return { user, accessToken: 'demo', refreshToken: 'demo' }
  if (path === '/me') return user
  if (path === '/devices') return devices
  if (path === '/drivers') return devices.map((d) => d.mainDriver)
  if (path === '/me/events') return events
  const report = path.match(/^\/devices\/(\w+)\/reports\/daily/)
  if (report) return daily(report[1])
  return {}
}

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: dir, stdio: 'ignore', detached: true })
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chromium' }) })
try {
  for (let i = 0; i < 40; i++) { try { await fetch(`http://localhost:${PORT}`); break } catch { await new Promise((r) => setTimeout(r, 200)) } }
  for (const [name, path, viewport, scale, clip] of [
    // the sidebar (x < 248) carries the app's own name, so the desktop picture shows the working area beside it
    ['app-dashboard', '/', { width: 1500, height: 939 }, 1.6, { x: 248, y: 0, width: 1252, height: 939 }], ['app-map-phone', '/map', { width: 390, height: 780 }, 2, undefined],
    // the two side screens of the command centre
    ['app-vehicles', '/vehicles', { width: 1448, height: 900 }, 1, { x: 248, y: 0, width: 1200, height: 900 }], ['app-alerts', '/alerts', { width: 1448, height: 900 }, 1, { x: 248, y: 0, width: 1200, height: 900 }],
  ]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: scale, timezoneId: 'Asia/Kolkata', locale: 'en-IN' })
    page.on('pageerror', (e) => console.log('pageerror', e.message))
    await page.route('**/api/v1/**', (r) => r.fulfill({ json: { data: answer(new URL(r.request().url()).pathname.replace('/api/v1', '')) } }))
    await page.routeWebSocket('**/socket.io/**', () => {})
    await page.addInitScript((u) => { localStorage.setItem('gps.refreshToken', 'demo'); localStorage.setItem('gps.user', JSON.stringify(u)); localStorage.setItem('pk.theme', '"dark"') }, user)
    await page.goto(`http://localhost:${PORT}${path}`)
    await page.locator(path === '/' || path === '/map' ? '.leaflet-marker-pane .bub' : 'main, h1, h2').first().waitFor({ timeout: 15000 })
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Skip' }).click({ timeout: 2500 }).catch(() => {})
    // In the built app Leaflet's stylesheet loads last and overrides the app's own marker picture size; put the app's rule back on top.
    await page.addStyleTag({ content: '.leaflet-container .mk .bub img{width:30px!important;height:auto!important}' })
    await page.mouse.move(1, 1)
    await page.waitForLoadState('networkidle').catch(() => {})
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `${out}/${name}.png`, clip })
    console.log(name)
  }
  // The 3D dashboard: one sharp picture of the whole app plus the position of every panel, so Blender can rebuild it as solid parts.
  const logo = `data:image/svg+xml;base64,${readFileSync('public/brand/fleetindia.svg').toString('base64')}`, layout = {}
  for (const [name, key, path, viewport, scale] of [['app-ui', 'wide', '/', { width: 1720, height: 1075 }, 1.6], ['app-ui-phone', 'tall', '/map', { width: 390, height: 780 }, 3]]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: scale, timezoneId: 'Asia/Kolkata', locale: 'en-IN' })
    await page.route('**/api/v1/**', (r) => r.fulfill({ json: { data: answer(new URL(r.request().url()).pathname.replace('/api/v1', '')) } }))
    await page.routeWebSocket('**/socket.io/**', () => {})
    await page.addInitScript((u) => { localStorage.setItem('gps.refreshToken', 'demo'); localStorage.setItem('gps.user', JSON.stringify(u)); localStorage.setItem('pk.theme', '"dark"') }, user)
    await page.goto(`http://localhost:${PORT}${path}`)
    await page.locator('.leaflet-marker-pane .bub').first().waitFor({ timeout: 15000 })
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Skip' }).click({ timeout: 2500 }).catch(() => {})
    await page.mouse.move(2, viewport.height - 200)
    await page.waitForLoadState('networkidle').catch(() => {})
    await page.waitForTimeout(1500)
    layout[key] = await page.evaluate(([key, vehicles, logo]) => {
      const box = (e) => { const r = e.getBoundingClientRect(), n = (v) => +v.toFixed(1); return { rect: [n(r.x), n(r.y), n(r.width), n(Math.min(r.height, innerHeight - r.y))], r: Math.min(parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0, r.height / 2, r.width / 2) } }
      const all = (q, root = document) => [...root.querySelectorAll(q)].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.top < innerHeight - 30 && r.left >= 0 })
      const panel = (name, e, raised = []) => ({ name, ...box(e), layers: raised.flatMap(([q, d]) => all(q, e).map((x) => ({ ...box(x), d }))) })
      const map = document.querySelector('.leaflet-marker-pane'), plates = all('.vrow .plate')
      const markers = [...map.querySelectorAll('.bub')].map((b, i) => { const r = b.getBoundingClientRect(), label = b.closest('.mk')?.textContent.trim() || '', v = vehicles.find((x) => label.includes(x.plate)) ?? vehicles[i], p = plates.find((x) => x.textContent.trim() === v.plate); return { x: r.x + r.width / 2, y: r.y + r.height / 2, kind: v.kind, status: v.status, plate: p ? box(p).rect : null } }).filter((m) => m.y < (key === 'tall' ? 460 : innerHeight - 30) && m.x > 0 && m.x < innerWidth)
      map.style.display = 'none'; document.querySelector('.leaflet-shadow-pane')?.style.setProperty('display', 'none')
      if (key === 'tall') return { w: innerWidth, h: innerHeight, markers, panels: [
        panel('TOPBAR', document.querySelector('.topbar'), [['.cmd-trigger', 0.4], ['.initials', 0.5]]), panel('MAP', document.querySelector('.map-main'), [['.map-btn', 0.6], ['.map-zoom', 0.6]]),
        panel('HEAD', document.querySelector('.map-side .head'), [['.chip', 0.4], ['.switch', 0.4]]), ...all('.vrow').map((e, i) => panel(`ROW${i}`, e, [['.thumb', 0.5]]))] }
      // the product is called FleetIndia now; the app itself still shows its earlier name here
      document.querySelector('.brand').innerHTML = `<img src="${logo}" style="height:38px;width:auto;margin-left:4px">`
      const [mapCard, fleet] = all('.main-side > .card')
      return { w: innerWidth, h: innerHeight, markers, panels: [
        panel('SIDEBAR', document.querySelector('.sidebar'), [['.nav-link.active', 0.4], ['.count', 0.35]]), panel('TOPBAR', document.querySelector('.topbar'), [['.cmd-trigger', 0.35], ['.right .initials', 0.4]]),
        panel('GREET', document.querySelector('.page-head'), [['.btn', 0.55]]), ...all('.grid.c4 > .card').map((e, i) => panel(`CARD${i}`, e, [['.kpi-icon', 0.5], ['.delta', 0.3]])),
        panel('MAP', mapCard, [['.chip', 0.5], ['.map-btn', 0.6], ['.map-zoom', 0.6]]), panel('FLEET', fleet, [['.thumb', 0.45]])] }
    }, [key, vehicles.map(({ plate, kind, status }) => ({ plate, kind, status })), logo])
    await page.waitForTimeout(400)
    await page.screenshot({ path: `${out}/${name}.png` })
    console.log(name, layout[key].panels.length, 'panels', layout[key].markers.length, 'vehicles')
  }
  writeFileSync('src/components/3d/dashboard.meta.json', JSON.stringify(layout, null, 1) + '\n')
} finally {
  await browser.close()
  try { process.kill(-server.pid) } catch {}
  if (!process.env.APP_COPY) rmSync(dir, { recursive: true, force: true })
}
