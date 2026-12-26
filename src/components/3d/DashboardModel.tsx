'use client'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { journey } from '@/components/three/journeyState'
import { seeded, smooth } from '@/components/three/math'
import { statusMeta, type Status } from '@/lib/demo/fleet'
import meta from './dashboard.meta.json'

const URL_UI = '/models/FT_UI_DASHBOARD_V01.glb', URL_FLEET = '/models/FT_VEHICLE_FLEET_V01.glb', DRACO = '/draco/', LAYER = 1
/** Centre of the dashboard, where every link ends. The camera paths are built around it. */
export const HUB = { y: 98, z: 60 }
/** Half height of each version, in metres. */
export const HALF = { wide: 13.75, tall: 22 }

type Key = 'wide' | 'tall'
const PICTURE = { wide: '/images/app-ui.webp', tall: '/images/app-ui-phone.webp' }, WIDTH = { wide: 44, tall: 22 }
/** Which panels step forward for each of the four benefits in section 03. */
const FOCUS: Record<Key, RegExp[]> = {
  wide: [/MAP/, /CARD[245]/, /FLEET|CARD[01]/, /CARD|FLEET/],
  tall: [/MAP/, /ROW0/, /ROW|HEAD/, /MAP|ROW|HEAD/],
}
const PAINT = { Truck: '#2b78d6', Van: '#3f63c8', Car: '#e2502f' } // the colours of the app's own vehicle pictures
const NODE = { Truck: 'TRUCK', Van: 'VAN', Car: 'CAR' }, SIZE = { Truck: 0.3, Van: 0.42, Car: 0.46 }

type Panel = { name: string; group: THREE.Group; home: THREE.Vector3; from: THREE.Vector3; turn: THREE.Vector3; delay: number; face: THREE.MeshBasicMaterial; lift: number; light: number }

/** Flat quad showing one rectangle of the app picture: the number plates under the vehicles. */
function plateGeometry([x, y, w, h]: number[], W: number, H: number, width: number) {
  const g = new THREE.PlaneGeometry(width, (width * h!) / w!), uv = g.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < 4; i++) uv.setXY(i, (x! + uv.getX(i) * w!) / W, (y! + (1 - uv.getY(i)) * h!) / H)
  return g
}

function useDashboard(key: Key) {
  const ui = useGLTF(URL_UI, DRACO), fleet = useGLTF(URL_FLEET, DRACO)
  return useMemo(() => {
    const root = new THREE.Group(), panels: Panel[] = [], rings: { mesh: THREE.Mesh; phase: number }[] = [], plates: THREE.MeshBasicMaterial[] = [], own: { dispose: () => void }[] = []
    const keep = <T extends { dispose: () => void }>(x: T) => { own.push(x); return x }
    const rim = keep(new THREE.MeshStandardMaterial({ color: '#4a4a4c', metalness: 0.75, roughness: 0.3, emissive: '#1d1d1f' }))
    const faces: THREE.MeshBasicMaterial[] = [], r = seeded(12), data = meta[key], scale = WIDTH[key] / data.w
    const picture = () => { const m = keep(new THREE.MeshBasicMaterial({ color: '#000', toneMapped: false, fog: false })); faces.push(m); return m }
    for (const source of ui.scene.children) {
      const name = source.name.match(new RegExp(`^FT_UI_${key.toUpperCase()}_(\\w+)_V01`))?.[1]
      if (!name) continue
      const group = source.clone(true) as THREE.Group, home = group.position.clone(), board = name === 'BOARD'
      const face = board ? keep(new THREE.MeshBasicMaterial({ color: '#121113', toneMapped: false, fog: false })) : picture()
      group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = (m.material as THREE.Material).name === 'ui_face' ? face : rim })
      root.add(group)
      const away = board ? new THREE.Vector3() : new THREE.Vector3(home.x * 0.9 + (r() - 0.5) * 16, home.y * 0.8 + (r() - 0.5) * 12, -16 - r() * 26)
      panels.push({ name, group, home, from: away, turn: board ? new THREE.Vector3() : new THREE.Vector3((r() - 0.5) * 1.3, (r() - 0.5) * 1.8, (r() - 0.5) * 0.5), delay: board ? 0 : r() * 0.14, face, lift: 0, light: 1 })
    }
    // the vehicles stand on the map, leaning towards the visitor as in the app's pictures
    const map = panels.find((p) => p.name === 'MAP')!, front = -0.72, ringShape = keep(new THREE.RingGeometry(0.8, 1, 40)), discShape = keep(new THREE.CircleGeometry(0.82, 32)), disc = keep(new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, fog: false }))
    const plateBack = keep(new THREE.MeshBasicMaterial({ color: '#141416', toneMapped: false, fog: false })), big = key === 'tall' ? 1.7 : 1
    data.markers.forEach((mk, i) => {
      const spot = new THREE.Group(), kind = mk.kind as keyof typeof NODE, status = mk.status as Status
      spot.position.set((data.w / 2 - mk.x) * scale - map.home.x, (data.h / 2 - mk.y) * scale - map.home.y, front)
      spot.scale.setScalar(big)
      const ringMat = keep(new THREE.MeshBasicMaterial({ color: statusMeta[status].color === '#f2f2f2' ? '#2a2a2c' : statusMeta[status].color, toneMapped: false, fog: false }))
      const ground = new THREE.Mesh(discShape, disc), ring = new THREE.Mesh(ringShape, ringMat)
      ground.rotation.y = ring.rotation.y = Math.PI; ground.position.z = -0.02; ring.position.z = -0.05
      spot.add(ground, ring)
      if (status === 'moving') {
        const wave = new THREE.Mesh(ringShape, keep(new THREE.MeshBasicMaterial({ color: statusMeta.moving.color, transparent: true, depthWrite: false, toneMapped: false, fog: false })))
        wave.rotation.y = Math.PI; wave.position.z = -0.03; spot.add(wave); rings.push({ mesh: wave, phase: i * 0.3 })
      }
      const lean = new THREE.Group(), body = fleet.nodes[`FT_VEHICLE_FLEET_${NODE[kind]}_V01`]!.clone(true)
      body.traverse((o) => {
        const m = o as THREE.Mesh
        if (!m.isMesh) return
        const old = m.material as THREE.MeshStandardMaterial, box = old.name === (kind === 'Car' ? 'fleet_paint' : 'fleet_white')
        const c = box ? new THREE.Color(PAINT[kind]) : old.name === 'fleet_cab' ? new THREE.Color('#e9eaec') : old.color.clone()
        if (status === 'offline' && old.name !== 'fleet_tyre') c.lerp(new THREE.Color('#8d8d8d'), 0.75)
        m.material = keep(new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.05, emissive: c, emissiveIntensity: 0.22, fog: false }))
      })
      if (kind === 'Truck') { body.scale.z = 0.58; body.position.z = 2.9 } // shortened, like the app's little truck
      lean.add(body)
      const turned = new THREE.Group(); turned.rotation.y = 1.95; turned.add(lean)
      const tilt = new THREE.Group(); tilt.rotation.x = -0.72; tilt.scale.setScalar(SIZE[kind]); tilt.position.set(0, -0.25, -0.55); tilt.add(turned)
      spot.add(tilt)
      if (mk.plate) {
        const width = 3.1, ink = picture(); plates.push(ink)
        const plate = new THREE.Mesh(keep(plateGeometry([mk.plate[0]!, mk.plate[1]!, 126, 24], data.w, data.h, width)), ink), back = new THREE.Mesh(keep(new THREE.BoxGeometry(width + 0.3, 0.8, 0.16)), plateBack)
        plate.rotation.y = Math.PI; plate.position.set(0, -1.55, -0.3); back.position.set(0, -1.55, -0.19); spot.add(back, plate)
      }
      map.group.add(spot)
    })
    root.traverse((o) => { o.layers.set(LAYER); o.frustumCulled = false })
    return { root, panels, rings, plates, faces, own }
  }, [ui.scene, fleet.nodes, key])
}

function Version({ name }: { name: Key }) {
  const { root, panels, rings, plates, faces, own } = useDashboard(name), { gl } = useThree(), asked = useRef(false)
  useEffect(() => () => { faces[0]?.map?.dispose(); own.forEach((x) => x.dispose()) }, [faces, own])
  useFrame(({ size, clock }, delta) => {
    const mine = (size.width / size.height < 0.95) === (name === 'tall'), { act, sol, cmd } = journey, t = clock.elapsedTime
    if (mine && !asked.current && act >= 2) { // only fetched once the visitor is on their way
      asked.current = true
      new THREE.TextureLoader().load(PICTURE[name], (map) => {
        map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 16
        gl.initTexture(map)
        for (const m of faces) { m.map = map; m.needsUpdate = true }
      })
    }
    root.visible = mine && act === 3 && sol > 2.72
    if (!root.visible) return
    const benefit = sol >= 4 && sol < 4.985 ? Math.min(3, Math.floor((sol - 4) / 0.245)) : -1, ease = 1 - Math.exp(-Math.min(delta, 0.05) * 5), shown = faces[0]?.map ? 1 : 0.02
    for (const p of panels) {
      const board = p.name === 'BOARD', k = smooth(2.74 + p.delay, 3.14 + p.delay, sol), out = 1 - k, chosen = benefit < 0 ? null : FOCUS[name][benefit]!.test(p.name)
      p.lift += ((chosen ? 2.6 : 0) - p.lift) * ease
      p.light += ((chosen === false ? 0.42 : 1) - p.light) * ease
      p.group.position.set(p.home.x + p.from.x * out, p.home.y + p.from.y * out, p.home.z + p.from.z * out - p.lift * (1 - smooth(0, 0.2, cmd)))
      p.group.rotation.set(p.turn.x * out, p.turn.y * out, p.turn.z * out)
      p.group.scale.setScalar(Math.max(0.001, board ? smooth(2.8, 3.1, sol) : smooth(2.72 + p.delay * 0.5, 2.92 + p.delay, sol)))
      if (!board) p.face.color.setScalar(p.light * shown)
      if (p.name === 'MAP') for (const m of plates) m.color.setScalar(p.light * shown)
    }
    for (const { mesh, phase } of rings) { const q = (t * 0.55 + phase) % 1; mesh.scale.setScalar(1 + q * 0.9); (mesh.material as THREE.MeshBasicMaterial).opacity = (1 - q) * 0.8 }
  })
  return <primitive object={root} />
}

/** The dashboard as a solid object. Panels fly in along the vehicles' links, lock together, and step forward when the text speaks about them. */
export function DashboardModel() {
  return <group position={[0, HUB.y, HUB.z]}><Version name="wide" /><Version name="tall" /></group>
}
for (const url of [URL_UI, URL_FLEET]) useGLTF.preload(url, DRACO)
