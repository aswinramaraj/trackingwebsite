'use client'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor, useGLTF } from '@react-three/drei'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { glowTexture, ringMaterial } from '@/components/three/glsl'
import { clamp01, sampleShots, smooth, type Shot } from '@/components/three/math'
import { statusMeta, vehicles } from '@/lib/demo/fleet'
import meta from './serve.meta.json'
import { serve } from './story'

const DRACO = '/draco/', URLS = { env: '/models/FT_ENV_SERVE_V01.glb', car: '/models/FT_VEHICLE_CAR_V01.glb', fleet: '/models/FT_VEHICLE_FLEET_V01.glb' }
const NIGHT = '#121314', PARKED = -15.5
/** 0..1 scroll share of the section, written by WhoWeServe; `phase` is the smoothed story phase the scene plays. */
export type Progress = { share: number; phase: number }

const WIDE: Shot[] = [
  { p: 0, pos: [15, 8, 13], look: [1.5, 2.6, -14], fov: 38 },
  { p: 1, pos: [11.4, 2.5, -7.4], look: [5.2, 0.9, -15.6], fov: 40 },
  { p: 1.8, pos: [10.6, 1.8, -8.6], look: [5.4, 0.85, -15.4], fov: 40 },
  { p: 2.5, pos: [22, 5.6, 6], look: [8, 1, -7], fov: 38 },
  { p: 3, pos: [33, 4.6, 9], look: [26, 1.2, -3], fov: 40 },
  { p: 3.55, pos: [104, 12, 18], look: [104, 1.5, -6], fov: 42 },
  { p: 4.1, pos: [150, 37, 30], look: [150, 0, -21], fov: 42 },
  { p: 4.8, pos: [152, 34, 27], look: [150, 0, -21], fov: 42 },
  { p: 5.5, pos: [157, 18, 5], look: [152.6, 0, -21], fov: 42 },
  { p: 6, pos: [158, 20, 6], look: [152.6, 0, -21], fov: 42 },
]
const TALL: Shot[] = [
  { p: 0, pos: [15, 8, 17], look: [2, 2.6, -14], fov: 50 },
  { p: 1, pos: [11, 3.4, -5.6], look: [5.6, 0.8, -14.4], fov: 60 },
  { p: 1.8, pos: [10.6, 2.9, -6.2], look: [5.6, 0.8, -14.4], fov: 60 },
  { p: 2.5, pos: [22, 7.5, 10], look: [8, 0.8, -7], fov: 46 },
  { p: 3, pos: [32, 6.5, 13], look: [26, 1, -3], fov: 48 },
  { p: 3.55, pos: [104, 20, 26], look: [104, 1.5, -6], fov: 52 },
  { p: 4.1, pos: [150, 62, 40], look: [150, 0, -20], fov: 56 },
  { p: 4.8, pos: [151, 58, 37], look: [150, 0, -20], fov: 56 },
  { p: 5.5, pos: [154, 26, 0], look: [152.6, 0, -31], fov: 56 },
  { p: 6, pos: [154.5, 28, 1], look: [152.6, 0, -31], fov: 56 },
]

type Place = { x: number; z: number; turn: number }
/** Out of the drive and left on to the road; `d` metres from the parking place. */
function leaving(d: number): Place {
  const straight = -7 - PARKED, arc = (Math.PI / 2) * 5
  if (d < straight) return { x: 6, z: PARKED + d, turn: 0 }
  if (d < straight + arc) { const a = (d - straight) / 5; return { x: 11 - Math.cos(a) * 5, z: -7 + Math.sin(a) * 5, turn: a } }
  return { x: 11 + d - straight - arc, z: -2, turn: Math.PI / 2 }
}
/** From the road, left through the depot gate and into a bay. Ends at 0. */
function arriving(left: number): Place {
  const bay = 22, arc = (Math.PI / 2) * 5
  if (left < bay) return { x: 153.2, z: -29 + left, turn: Math.PI }
  if (left < bay + arc) { const a = (left - bay) / 5; return { x: 148.2 + Math.cos(a) * 5, z: -7 + Math.sin(a) * 5, turn: Math.PI - a } }
  return { x: 148.2 - (left - bay - arc), z: -2, turn: Math.PI / 2 }
}
const driven = (p: number) => p < 2 ? 0 : p < 3 ? 32 * (p - 2) ** 1.6 : p < 3.55 ? 32 + ((p - 3) / 0.55) * 78 : 110 + (p - 3.55) * 170

/** Smooths the scroll and flies the camera. */
function Director({ progress }: { progress: RefObject<Progress> }) {
  const { camera, scene } = useThree(), look = useMemo(() => new THREE.Vector3(), []), share = useRef(-1), pointer = useRef([0, 0])
  useEffect(() => { scene.background = new THREE.Color(NIGHT); scene.fog = new THREE.FogExp2(NIGHT, 0.006) }, [scene])
  useEffect(() => {
    const move = (e: PointerEvent) => { pointer.current = [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2] }
    addEventListener('pointermove', move, { passive: true })
    return () => removeEventListener('pointermove', move)
  }, [])
  useFrame(({ size: { width, height } }, delta) => {
    const s = progress.current, cam = camera as THREE.PerspectiveCamera, tall = width / height < 0.95
    share.current = share.current < 0 ? s.share : share.current + (s.share - share.current) * (1 - Math.exp(-Math.min(delta, 0.05) * 6))
    const p = s.phase = serve.phaseAt(share.current)
    cam.fov = sampleShots(tall ? TALL : WIDE, p, cam.position, look)
    cam.position.x += pointer.current[0]! * 0.35; cam.position.y += pointer.current[1]! * 0.15
    ;(scene.fog as THREE.FogExp2).density = 0.007 - 0.0035 * smooth(3.4, 4.1, p)
    cam.setViewOffset(width, height, tall ? 0 : -0.16 * width, tall ? -(0.07 + 0.07 * smooth(3.7, 4.2, p) + 0.06 * smooth(4.9, 5.3, p)) * height : 0, width, height) // the words sit on the left, or above on phones
    cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
  }, -1)
  return null
}

/** Lit pools under the lamps and soft shadows under vehicles: flat pictures instead of real lights. */
const Blob = ({ map, size, color, opacity, at }: { map: THREE.Texture; size: [number, number]; color: string; opacity: number; at: [number, number, number] }) => (
  <mesh position={at} rotation-x={-Math.PI / 2} renderOrder={1}><planeGeometry args={size} /><meshBasicMaterial map={map} color={color} transparent opacity={opacity} depthWrite={false} blending={color === '#000000' ? THREE.NormalBlending : THREE.AdditiveBlending} toneMapped={false} /></mesh>
)

function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d')!, grad = g.createRadialGradient(32, 32, 4, 32, 32, 32)
  grad.addColorStop(0, '#fff'); grad.addColorStop(0.55, 'rgba(255,255,255,.75)'); grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

function Surroundings({ glow }: { glow: THREE.Texture }) {
  const { scene } = useGLTF(URLS.env, DRACO)
  useEffect(() => scene.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
    if (m?.name === 'serve_window_warm') { m.color.set('#000000'); m.emissive.set('#ff9a3d'); m.emissiveIntensity = 0.85 }
    if (m?.name === 'serve_accent') { m.color.set('#000000'); m.emissive.set('#ffc020'); m.emissiveIntensity = 0.9 }
    if (m?.name === 'serve_window_cool') { m.color.set('#000000'); m.emissive.set('#ffd9a8'); m.emissiveIntensity = 0.5 }
  }), [scene])
  const points = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([...meta.lamps.flatMap(([x, z]) => [x!, 6.65, z!]), ...meta.masts.flatMap(([x, z]) => [x! - 1, 12.9, z! + 0.5, x! + 1, 12.9, z! + 0.5]), -2.9, 2.9, -14.4], 3))
    return g
  }, [])
  useEffect(() => () => points.dispose(), [points])
  return (
    <>
      <primitive object={scene} />
      <points geometry={points}><pointsMaterial map={glow} size={4.2} color="#ffd9a3" transparent opacity={0.8} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>
      {meta.lamps.map(([x, z]) => <Blob key={x} map={glow} size={[26, 17]} color="#ffcf94" opacity={0.3} at={[x!, 0.16, z! + 2]} />)}
      {meta.masts.map(([x, z]) => <Blob key={x} map={glow} size={[74, 58]} color="#ffe2bd" opacity={0.3} at={[x!, 0.06, z! + 3]} />)}
    </>
  )
}

/** The edge of an area drawn in the app, standing on the ground as a low curtain of light. */
function Area({ box: [x0, z0, x1, z1], height, show }: { box: [number, number, number, number]; height: number; show: () => number }) {
  const ref = useRef<THREE.Mesh>(null)
  const [geometry, material] = useMemo(() => {
    const g = new THREE.BufferGeometry(), pos: number[] = [], uv: number[] = [], idx: number[] = []
    ;[[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]].forEach(([x, z], i) => { pos.push(x!, 0.08, z!, x!, height, z!); uv.push(i, 0, i, 1); if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1) } })
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
    return [g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, uniforms: { uShow: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float uShow; varying vec2 vUv; void main(){ float a=pow(1.-vUv.y,2.)*.34+smoothstep(.09,.0,vUv.y)*.6; gl_FragColor=vec4(1.,.55,.02,a*uShow);
        #include <colorspace_fragment>
      }`,
    })]
  }, [x0, z0, x1, z1, height])
  useEffect(() => () => { geometry.dispose(); material.dispose() }, [geometry, material])
  useFrame(() => { const v = show(); material.uniforms.uShow!.value = v; ref.current!.visible = v > 0.01 })
  return <mesh ref={ref} geometry={geometry} material={material} renderOrder={3} />
}

function FamilyCar({ progress, glow, at }: { progress: RefObject<Progress>; glow: THREE.Texture; at: THREE.Vector3 }) {
  const { nodes } = useGLTF(URLS.car, DRACO), root = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null), wheels = useRef<(THREE.Group | null)[]>([]), ring = useRef<THREE.Mesh>(null), beam = useRef<THREE.Mesh>(null), lamps = useRef<THREE.Group>(null)
  const parts = useMemo(() => ({ car: nodes.FT_VEHICLE_CAR_V01!.clone(), wheels: [0, 1, 2, 3].map(() => nodes.FT_VEHICLE_WHEEL_V01!.clone()) }), [nodes]), wave = useMemo(() => { const m = ringMaterial(); m.uniforms.uColor!.value.set('#ffc928'); return m }, []), shadow = useMemo(shadowTexture, [])
  const bulbs = useMemo(() => { const out: THREE.MeshStandardMaterial[] = []; parts.car.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m && /car_(head|tail)/.test(m.name)) out.push(m) }); return out }, [parts])
  useEffect(() => { for (const o of [parts.car, ...parts.wheels]) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0) } }, [parts])
  useEffect(() => () => { wave.dispose(); shadow.dispose() }, [wave, shadow])
  useFrame(({ clock }) => {
    const p = progress.current.phase, t = clock.elapsedTime, d = driven(p), { x, z, turn } = leaving(d)
    const knock = smooth(1.1, 1.25, p) * (1 - smooth(1.8, 1.95, p)), shake = knock * Math.max(0, Math.sin(t * 2.2)) ** 6
    root.current!.position.set(x, 0.05, z); root.current!.rotation.y = turn; at.set(x, 2.1, z)
    body.current!.rotation.z = Math.sin(t * 46) * 0.006 * shake; body.current!.position.y = Math.sin(t * 39) * 0.004 * shake
    wheels.current.forEach((w, i) => { if (w) w.rotation.x = (i % 2 ? -1 : 1) * (d / 0.33) })
    wave.uniforms.uTime!.value = t * 1.6; wave.uniforms.uOpacity!.value = knock * 0.9; ring.current!.visible = knock > 0.01
    const on = smooth(1.95, 2.05, p); for (const m of bulbs) m.emissiveIntensity = 0.04 + on; lamps.current!.visible = on > 0.01; (beam.current!.material as THREE.MeshBasicMaterial).opacity = on * 0.42
  })
  return (
    <group ref={root}>
      <group ref={body}><primitive object={parts.car} /></group>
      {parts.wheels.map((w, i) => <group key={i} position={[0, 0.33, i < 2 ? 1.34 : -1.32]} rotation-y={i % 2 ? Math.PI : 0}><group ref={(g) => { wheels.current[i] = g }}><primitive object={w} /></group></group>)}
      <Blob map={shadow} size={[3, 5.6]} color="#000000" opacity={0.85} at={[0, 0.03, 0]} />
      <mesh ref={ring} material={wave} rotation-x={-Math.PI / 2} position-y={0.06} renderOrder={2}><planeGeometry args={[11, 11]} /></mesh>
      <group ref={lamps}>
        <mesh ref={beam} rotation-x={-Math.PI / 2} position={[0, 0.12, 7]} renderOrder={2}><planeGeometry args={[7, 13]} /><meshBasicMaterial map={glow} color="#fff1d6" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
        {[[-0.6, 0.7, 2.16, 1.5, '#fff1d6'], [0.6, 0.7, 2.16, 1.5, '#fff1d6'], [-0.66, 0.9, -2.16, 0.9, '#ff3b24'], [0.66, 0.9, -2.16, 0.9, '#ff3b24']].map(([a, b, c, s, color], i) => <sprite key={i} position={[a as number, b as number, c as number]} scale={s as number}><spriteMaterial map={glow} color={color as string} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></sprite>)}
      </group>
    </group>
  )
}

/** The six demonstration vehicles, each doing what the demo data says: three on the road, one parked, one offline, and the van that arrives. */
const LANE = 132, ROAD: Record<string, number> = { v1: 0, v2: 46, v4: 90 }, BAY: Record<string, number> = { v5: 4, v6: 8 }, TOP = { Truck: 5.2, Van: 3.4, Car: 2.6 }
function Fleet({ progress, spots }: { progress: RefObject<Progress>; spots: THREE.Vector3[] }) {
  const { nodes } = useGLTF(URLS.fleet, DRACO), refs = useRef<(THREE.Group | null)[]>([]), shadow = useMemo(shadowTexture, [])
  useEffect(() => () => shadow.dispose(), [shadow])
  const bodies = useMemo(() => vehicles.map((v, i) => {
    const o = nodes[`FT_VEHICLE_FLEET_${v.kind.toUpperCase()}_V01`]!.clone(); o.position.set(0, 0, 0)
    o.traverse((c) => {
      const m = c as THREE.Mesh
      if (!m.isMesh) return
      const mat = (m.material as THREE.MeshStandardMaterial).clone(); mat.side = THREE.DoubleSide
      if (mat.name === 'fleet_paint') mat.color.set(['#e4e4e5', '#8f9091', '#ececed', '#d4d4d5', '#ececed', '#6d6e70'][i]!)
      m.material = mat
    })
    return o
  }), [nodes])
  useEffect(() => () => bodies.forEach((o) => o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) (m.material as THREE.Material).dispose() })), [bodies])
  useFrame(({ clock }) => {
    const p = progress.current.phase
    vehicles.forEach((v, i) => {
      const g = refs.current[i]!
      let at: Place, size = 1
      if (v.id === 'v3') at = arriving(95 * (1 - smooth(4.5, 5.55, p)))
      else if (v.id in ROAD) { const s = (((ROAD[v.id]! - clock.elapsedTime * 7) % LANE) + LANE) % LANE; at = { x: 88 + s, z: 2.1, turn: -Math.PI / 2 }; size = smooth(0, 8, s) * (1 - smooth(LANE - 8, LANE, s)) }
      else { const [x, z] = meta.bays[BAY[v.id]!]!; at = { x: x!, z: v.kind === 'Truck' ? -26 : z!, turn: 0 } }
      g.visible = p > 2.9 && size > 0.01; g.position.set(at.x, 0.04, at.z); g.rotation.y = at.turn; g.scale.setScalar(Math.max(0.001, size))
      spots[i]!.set(at.x - (v.kind === 'Truck' ? 5 * Math.sin(at.turn) : 0), TOP[v.kind], at.z - (v.kind === 'Truck' ? 5 * Math.cos(at.turn) : 0))
    })
  })
  return <>{vehicles.map((v, i) => <group key={v.id} ref={(g) => { refs.current[i] = g }}><primitive object={bodies[i]!} /><Blob map={shadow} size={v.kind === 'Truck' ? [4.4, 18.5] : [3.4, 7]} color="#000000" opacity={0.85} at={[0, 0.03, v.kind === 'Truck' ? -5 : 0]} /></group>)}</>
}

const World = ({ progress, car, spots }: { progress: RefObject<Progress>; car: THREE.Vector3; spots: THREE.Vector3[] }) => {
  const glow = useMemo(glowTexture, [])
  useEffect(() => () => glow.dispose(), [glow])
  return (
    <>
      <hemisphereLight args={['#93a3b3', '#1c1a18', 0.8]} />
      <directionalLight position={[30, 26, 22]} intensity={0.75} color="#b9cbe0" />
      <pointLight position={[-1.5, 3, -12.6]} intensity={60} distance={20} decay={1.7} color="#ffc182" />
      <pointLight position={[11.5, 5.4, -9]} intensity={62} distance={22} decay={1.7} color="#ffd9ad" />
      <pointLight position={[150, 14, -32]} intensity={1000} distance={85} decay={1.7} color="#ffe0b8" />
      <Surroundings glow={glow} />
      <Area box={[-11.6, -31, 11.6, -7.1]} height={2.6} show={() => smooth(1.95, 2.2, progress.current.phase) * (1 - smooth(2.85, 3.05, progress.current.phase))} />
      <Area box={[103.4, -62, 196.6, -7]} height={5} show={() => smooth(4.75, 5.1, progress.current.phase)} />
      <FamilyCar progress={progress} glow={glow} at={car} />
      <Fleet progress={progress} spots={spots} />
      <Environment resolution={128} frames={1}>
        <color attach="background" args={['#1a1c1e']} />
        <Lightformer intensity={3} position={[0, 6, 2]} scale={[10, 2, 1]} rotation-x={Math.PI / 2} />
        <Lightformer intensity={2.2} position={[6, 2, 3]} scale={[8, 0.8, 1]} rotation-y={-Math.PI / 2} color="#ffe2bd" />
        <Lightformer intensity={1.2} position={[-6, 3, 0]} scale={[8, 1.4, 1]} rotation-y={Math.PI / 2} color="#cfe0ee" />
      </Environment>
    </>
  )
}

/** Name tags follow their vehicles as ordinary HTML, so they stay sharp. */
function Tags({ progress, car, spots, els }: { progress: RefObject<Progress>; car: THREE.Vector3; spots: THREE.Vector3[]; els: RefObject<(HTMLElement | null)[]> }) {
  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size }) => {
    const p = progress.current.phase, fleet = smooth(3.95, 4.2, p)
    els.current.forEach((el, i) => {
      if (!el) return
      const from = i ? spots[i - 1]! : car
      let show = i ? fleet * (from.x > 86 && from.x < 236 ? 1 : 0) : smooth(1, 1.2, p) * (1 - smooth(3.3, 3.5, p))
      v.copy(from).project(camera); if (v.z > 1 || Math.abs(v.x) > 0.93 || (size.width / size.height < 0.95 ? v.y > (p > 4.95 ? -0.22 : p > 1.95 && p < 3 ? 0.06 : 0.24) : v.x < -0.2 && v.y > -0.55)) show = 0 // never over the words
      el.style.opacity = String(clamp01(show)); el.style.transform = `translate(${((v.x + 1) / 2) * size.width}px,${((1 - v.y) / 2) * size.height}px)`
    })
  })
  return null
}

/** Prepares every material in the background before the first frame, so loading does not interrupt scrolling. */
function Prepare({ done }: { done: () => void }) {
  const { gl, scene, camera } = useThree()
  useEffect(() => { let on = true; const go = () => { if (on) done() }; gl.compileAsync(scene, camera).then(go, go); return () => { on = false } }, [gl, scene, camera, done])
  return null
}

function Ready({ onReady }: { onReady: () => void }) {
  const frames = useRef(0)
  useFrame(() => { if (++frames.current === 3) onReady() })
  return null
}

export default function ServeCanvas({ tier, active, progress, onReady, onLost }: { tier: 'low' | 'high'; active: boolean; progress: RefObject<Progress>; onReady: () => void; onLost: () => void }) {
  const [dpr, setDpr] = useState(tier === 'high' ? 1.75 : 1.4), els = useRef<(HTMLElement | null)[]>([]), [compiled, setCompiled] = useState(false), prepared = useCallback(() => setCompiled(true), [])
  const [car, spots] = useMemo(() => [new THREE.Vector3(), vehicles.map(() => new THREE.Vector3())], [])
  const tag = 'label-type absolute bottom-2 left-0 flex -translate-x-1/2 items-center gap-2 border border-line bg-coal/90 px-2 py-1 whitespace-nowrap'
  return (
    <>
      <Canvas aria-hidden frameloop={active && compiled ? 'always' : 'never'} dpr={[1, dpr]} camera={{ position: [15, 8, 13], fov: 38, near: 0.3, far: 420 }}
        gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}
        onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', onLost, { once: true })}>
        <PerformanceMonitor bounds={() => [40, 1000]} onDecline={() => setDpr(1)} />
        <Director progress={progress} />
        <Suspense fallback={null}><World progress={progress} car={car} spots={spots} /><Tags progress={progress} car={car} spots={spots} els={els} /><Prepare done={prepared} /><Ready onReady={onReady} /></Suspense>
      </Canvas>
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div ref={(el) => { els.current[0] = el }} style={{ opacity: 0 }} className="absolute top-0 left-0"><span className={tag}><span className="size-2 rounded-full bg-brand" />Family car</span></div>
        {vehicles.map((v, i) => <div key={v.id} ref={(el) => { els.current[i + 1] = el }} style={{ opacity: 0 }} className="absolute top-0 left-0"><span className={tag}><span className="size-2 rounded-full" style={{ background: statusMeta[v.status].ink }} /><span className="max-md:hidden">{v.name}</span><span className="md:hidden">{v.plate.slice(-4)}</span></span></div>)}
      </div>
    </>
  )
}
for (const url of Object.values(URLS)) useGLTF.preload(url, DRACO)
