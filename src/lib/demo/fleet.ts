/**
 * DEMONSTRATION DATA. Invented vehicles on real roads around Coimbatore.
 * Plates use the unassigned code "TN 00", so they cannot match a real vehicle.
 * Shapes follow the customer API (tracker-app/src/api/dto.js) so a real client could replace this file.
 */
import routesJson from './routes.json'

export type LngLat = [number, number]
/** The app also has "No GPS" (online, ignition on, no fresh position); no demo vehicle is in that state. */
export type Status = 'moving' | 'stopped' | 'offline'
export type RouteId = keyof typeof routesJson
export type DemoVehicle = {
  id: string; plate: string; name: string; kind: 'Truck' | 'Van' | 'Car'; status: Status; driver: string
  route: RouteId; /** position along the route, 0..1 */ at: number; speed: number; ignition: boolean
  batteryPercent: number; gsmSignal: number; satellites: number; todayKm: number; trips: number; lastSeen: string; serviceDays: number
  /** road and area at `at`, as the app's address lookup words it */ place: string
}
export type DemoAlert = { id: string; vehicle: string; type: string; text: string; time: string; severe: boolean }
export type DemoTrip = { id: string; vehicle: string; day: 'Today' | 'Yesterday'; from: string; to: string; start: string; end: string; km: number; max: number; idleMin: number }

export const routes = routesJson as unknown as Record<RouteId, { distanceKm: number; coordinates: LngLat[] }>

export const vehicles: DemoVehicle[] = [
  { id: 'v1', plate: 'TN 00 FT 0101', name: 'Long-haul 1', kind: 'Truck', status: 'moving', driver: 'Driver A', route: 'r-avinashi', at: 0.42, speed: 54, ignition: true, batteryPercent: 100, gsmSignal: 4, satellites: 11, todayKm: 146.2, trips: 3, lastSeen: 'Now', serviceDays: 41, place: 'Tiruchi Road, Coimbatore' },
  { id: 'v2', plate: 'TN 00 FT 0102', name: 'Long-haul 2', kind: 'Truck', status: 'moving', driver: 'Driver B', route: 'r-pollachi', at: 0.58, speed: 47, ignition: true, batteryPercent: 100, gsmSignal: 3, satellites: 9, todayKm: 118.7, trips: 2, lastSeen: 'Now', serviceDays: 12, place: 'Pollachi Road, Malumachampatti' },
  { id: 'v3', plate: 'TN 00 FT 0103', name: 'City van', kind: 'Van', status: 'stopped', driver: 'Driver C', route: 'r-ring', at: 0.36, speed: 0, ignition: true, batteryPercent: 100, gsmSignal: 4, satellites: 10, todayKm: 62.4, trips: 7, lastSeen: 'Now', serviceDays: 88, place: 'Ward 30, North Zone, Coimbatore' },
  { id: 'v4', plate: 'TN 00 FT 0104', name: 'North van', kind: 'Van', status: 'moving', driver: 'Driver D', route: 'r-mettupalayam', at: 0.3, speed: 38, ignition: true, batteryPercent: 100, gsmSignal: 3, satellites: 8, todayKm: 71.9, trips: 5, lastSeen: 'Now', serviceDays: 5, place: 'Mettupalayam Road, GN Mills' },
  { id: 'v5', plate: 'TN 00 FT 0105', name: 'Service car', kind: 'Car', status: 'stopped', driver: 'Driver E', route: 'r-trichy', at: 0.78, speed: 0, ignition: false, batteryPercent: 75, gsmSignal: 4, satellites: 10, todayKm: 33.5, trips: 4, lastSeen: '2 min ago', serviceDays: 120, place: 'Trichy Highway, Papampatti Pirivu' },
  { id: 'v6', plate: 'TN 00 FT 0106', name: 'West truck', kind: 'Truck', status: 'offline', driver: 'Driver F', route: 'r-palakkad', at: 0.9, speed: 0, ignition: false, batteryPercent: 50, gsmSignal: 0, satellites: 0, todayKm: 0, trips: 0, lastSeen: '3 h ago', serviceDays: 27, place: 'Navakkarai, Coimbatore South' },
]

export const statusMeta: Record<Status, { label: string; /** for 3D */ color: string; /** for the page: follows the section's tone */ ink: string }> = {
  moving: { label: 'Moving', color: '#5aaeff', ink: 'var(--color-go)' },
  stopped: { label: 'Stopped', color: '#f2f2f2', ink: '#f2f2f2' },
  offline: { label: 'Offline', color: '#8a8a8a', ink: '#8a8a8a' },
}

/** Circle geofence, as in the API: center + radiusM. */
export const depot = { name: 'City depot', center: [76.9905, 11.0405] as LngLat, radiusM: 2600 }

export const alerts: DemoAlert[] = [
  { id: 'a1', vehicle: 'v6', type: 'Offline', text: 'No data for 10 minutes', time: '11:42', severe: true },
  { id: 'a2', vehicle: 'v1', type: 'Overspeed', text: 'Above the 60 km/h limit for 30 seconds', time: '11:18', severe: true },
  { id: 'a3', vehicle: 'v3', type: 'Geofence', text: 'Entered City depot', time: '10:56', severe: false },
  { id: 'a4', vehicle: 'v5', type: 'Ignition off', text: 'Engine switched off', time: '10:31', severe: false },
  { id: 'a5', vehicle: 'v4', type: 'Geofence', text: 'Left City depot', time: '09:47', severe: false },
]

/** One recorded trip per vehicle. Each follows that vehicle's route, so distance and end points match the map. */
export const trips: DemoTrip[] = [
  { id: 't1', vehicle: 'v1', day: 'Today', from: 'Station Flyover, Coimbatore', to: 'Arasur, Sulur', start: '06:10', end: '06:58', km: 26.4, max: 63, idleMin: 6 },
  { id: 't2', vehicle: 'v2', day: 'Today', from: 'Ukkadam, Coimbatore', to: 'Kinathukadavu', start: '06:45', end: '07:24', km: 22.2, max: 58, idleMin: 5 },
  { id: 't3', vehicle: 'v3', day: 'Today', from: 'Ward 37, Coimbatore', to: 'Mettupalayam Road, Vadakovai', start: '08:05', end: '08:52', km: 19.7, max: 48, idleMin: 9 },
  { id: 't4', vehicle: 'v4', day: 'Today', from: 'Ward 21, Coimbatore', to: 'Veerapandi Pirivu', start: '09:47', end: '10:22', km: 17.4, max: 52, idleMin: 5 },
  { id: 't5', vehicle: 'v5', day: 'Today', from: 'Race Course, Coimbatore', to: 'Sulur', start: '10:02', end: '10:31', km: 18.9, max: 56, idleMin: 2 },
  { id: 't6', vehicle: 'v6', day: 'Yesterday', from: 'Oppanakara Street, Coimbatore', to: 'Palakkad Road, Coimbatore South', start: '16:20', end: '17:05', km: 23.5, max: 61, idleMin: 7 },
]

export const week = [
  { day: 'Mon', km: 498 }, { day: 'Tue', km: 542 }, { day: 'Wed', km: 517 }, { day: 'Thu', km: 604 },
  { day: 'Fri', km: 571 }, { day: 'Sat', km: 386 }, { day: 'Today', km: Math.round(vehicles.reduce((a, v) => a + v.todayKm, 0)) },
]

/** Point and heading at fraction t of a polyline. */
export function along(line: LngLat[], t: number): { point: LngLat; heading: number; index: number } {
  const k = Math.cos((11 * Math.PI) / 180)
  const len = (a: LngLat, b: LngLat) => Math.hypot((b[0] - a[0]) * k, b[1] - a[1])
  let total = 0
  for (let i = 1; i < line.length; i++) total += len(line[i - 1]!, line[i]!)
  let left = Math.min(1, Math.max(0, t)) * total
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!, b = line[i]!, d = len(a, b)
    if (left <= d || i === line.length - 1) {
      const f = d ? Math.min(1, left / d) : 0
      return { point: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], heading: (Math.atan2((b[0] - a[0]) * k, b[1] - a[1]) * 180) / Math.PI, index: i }
    }
    left -= d
  }
  return { point: line[0]!, heading: 0, index: 0 }
}
