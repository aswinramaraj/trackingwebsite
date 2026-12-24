import * as THREE from 'three'

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
export const smooth = (a: number, b: number, v: number) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t) }

export type Shot = { p: number; pos: [number, number, number]; look: [number, number, number]; fov: number }

/** Smooth camera path through keyed shots (Catmull-Rom per segment, non-uniform keys). */
export function sampleShots(shots: Shot[], p: number, pos: THREE.Vector3, look: THREE.Vector3): number {
  let i = shots.findIndex((s) => s.p > p) - 1
  if (i < 0) i = p <= shots[0]!.p ? 0 : shots.length - 2
  const at = (k: number) => shots[Math.min(shots.length - 1, Math.max(0, k))]!
  const a = at(i), b = at(i + 1)
  const t = clamp01((p - a.p) / (b.p - a.p))
  const cr = (p0: number, p1: number, p2: number, p3: number) =>
    0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t)
  const mix = (key: 'pos' | 'look', c: 0 | 1 | 2) => cr(at(i - 1)[key][c], a[key][c], b[key][c], at(i + 2)[key][c])
  pos.set(mix('pos', 0), mix('pos', 1), mix('pos', 2))
  look.set(mix('look', 0), mix('look', 1), mix('look', 2))
  return a.fov + (b.fov - a.fov) * t * t * (3 - 2 * t)
}

/** Flat ribbon on the ground. uv.x = metres along the path, uv.y = 0..1 across it. */
export function ribbon(points: THREE.Vector3[], width: number): { geometry: THREE.BufferGeometry; length: number } {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  const dir = new THREE.Vector3()
  let length = 0
  points.forEach((pt, i) => {
    dir.subVectors(points[Math.min(points.length - 1, i + 1)]!, points[Math.max(0, i - 1)]!).normalize()
    if (i) length += pt.distanceTo(points[i - 1]!)
    const nx = -dir.z * (width / 2), nz = dir.x * (width / 2)
    pos.push(pt.x + nx, pt.y, pt.z + nz, pt.x - nx, pt.y, pt.z - nz)
    uv.push(length, 0, length, 1)
    if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1) }
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(idx)
  return { geometry, length }
}

/** Deterministic random numbers, so the city is the same on every visit. */
export function seeded(seed: number) {
  let s = seed
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
}
