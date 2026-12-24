'use client'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { beamMaterial, ringMaterial, routeMaterial } from '@/components/three/glsl'
import { journey, mark } from '@/components/three/journeyState'
import { clamp01, ribbon, seeded, smooth } from '@/components/three/math'
import meta from './visibility.meta.json'

const URLS = {
  highway: '/models/FT_ENV_HIGHWAY_V01.glb', dressing: '/models/FT_ENV_DRESSING_V01.glb',
  signal: '/models/FT_FX_GPS_SIGNAL_V01.glb', camera: '/models/FT_CAMERA_VISIBILITY_V01.glb',
}
const DRACO = '/draco/', TILE = meta.tile
/** Drawn by the main camera only: the wet road's reflection pass sees layer 0. */
const NO_REFLECTION = 1
const dummy = new THREE.Object3D()

/** Camera path authored in Blender. Filled in once the clip has loaded. */
export const rig: { sample: ((phase: number, pos: THREE.Vector3, look: THREE.Vector3) => number) | null } = { sample: null }

function CameraPath() {
  const { animations } = useGLTF(URLS.camera, DRACO)
  useEffect(() => {
    const tracks = animations.flatMap((a) => a.tracks)
    const find = (name: string) => tracks.find((t) => t.name.startsWith(name) && t.name.endsWith('.position'))
    const cam = find('FT_CAMERA_VISIBILITY'), target = find('FT_CAMERA_TARGET')
    if (!cam || !target) { console.warn('Camera path missing from', URLS.camera); return }
    const at = (t: THREE.KeyframeTrack, s: number, out: THREE.Vector3) => {
      const { times, values } = t
      let i = 0, hi = times.length - 1
      while (i < hi - 1) { const m = (i + hi) >> 1; if (times[m]! <= s) i = m; else hi = m }
      const k = clamp01((s - times[i]!) / (times[hi]! - times[i]! || 1)), v = (n: number) => values[i * 3 + n]! + (values[hi * 3 + n]! - values[i * 3 + n]!) * k
      out.set(v(0), v(1), v(2))
    }
    const fov = meta.fov as [number, number][]
    rig.sample = (phase, pos, look) => {
      const s = (phase * meta.framesPerPhase) / meta.fps
      at(cam, s, pos); at(target, s, look)
      const i = Math.max(1, fov.findIndex((f) => f[0] >= phase)), a = fov[i - 1]!, b = fov[i]!
      return a[1] + (b[1] - a[1]) * clamp01((phase - a[0]) / (b[0] - a[0]))
    }
    return () => { rig.sample = null }
  }, [animations])
  return null
}

/** Shared-geometry copies of the Blender road tile, moving under the truck and wrapping every TILE metres. */
function Road({ tiles }: { tiles: number }) {
  const { scene } = useGLTF(URLS.highway, DRACO), ref = useRef<THREE.Group>(null)
  const copies = useMemo(() => Array.from({ length: tiles }, (_, i) => { const c = scene.clone(true); c.position.z = (i - 1) * TILE; c.traverse((o) => o.layers.set(NO_REFLECTION)); return c }), [scene, tiles])
  useFrame(() => { ref.current!.position.z = -(journey.travelled % TILE) })
  return <group ref={ref}>{copies.map((c, i) => <primitive key={i} object={c} />)}</group>
}

function useDressing() {
  const { nodes } = useGLTF(URLS.dressing, DRACO)
  return useMemo(() => {
    const parts = (name: string) => { const out: THREE.Mesh[] = []; nodes[name]?.traverse((o) => { if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh) }); return out }
    return { tree: parts('FT_ENV_TREE_V01'), city: parts('FT_ENV_CITY_DISTANT_V01') }
  }, [nodes])
}

function Trees({ parts, perTile, tiles }: { parts: THREE.Mesh[]; perTile: number; tiles: number }) {
  const group = useRef<THREE.Group>(null), refs = useRef<(THREE.InstancedMesh | null)[]>([])
  useLayoutEffect(() => {
    const r = seeded(9), spots: [number, number, number, number][] = []
    const ramps = Object.values(meta.ramps) as [number, number][][]
    while (spots.length < perTile) {
      const x = r() > 0.42 ? 25 + r() ** 1.4 * 110 : -36 - r() ** 1.4 * 110, z = r() * TILE
      // keep slip roads clear, also where they cross into the next tile
      if (ramps.some((p) => p.some(([px, pz]) => Math.hypot(px - x, pz - z) < 11 || Math.hypot(px - x, pz - TILE - z) < 11))) continue
      spots.push([x, z, 0.7 + r() * 0.9, r() * 6])
    }
    for (const m of refs.current) {
      if (!m) continue
      for (let t = 0; t < tiles; t++) spots.forEach(([x, z, s, a], i) => { dummy.position.set(x, -0.1, z + (t - 1) * TILE); dummy.rotation.set(0, a, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); m.setMatrixAt(t * perTile + i, dummy.matrix) })
      m.instanceMatrix.needsUpdate = true
    }
  }, [perTile, tiles, parts])
  useFrame(() => { group.current!.position.z = -(journey.travelled % TILE) })
  return <group ref={group}>{parts.map((p, i) => <instancedMesh key={i} ref={(m) => { refs.current[i] = m }} args={[p.geometry, p.material, perTile * tiles]} layers={NO_REFLECTION} frustumCulled={false} />)}</group>
}

/** Skyline on the horizon. It stays put, like anything far enough away. */
function Skyline({ parts }: { parts: THREE.Mesh[] }) {
  const materials = useMemo(() => parts.map((p) => {
    const name = (p.material as THREE.Material).name
    return new THREE.MeshBasicMaterial({ color: name === 'window_warm' ? '#d99a5b' : name === 'window_cool' ? '#e8d9c4' : '#161617', fog: false })
  }), [parts])
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials])
  return <>{parts.map((p, i) => <mesh key={i} geometry={p.geometry} material={materials[i]} layers={NO_REFLECTION} />)}</>
}

/** The planned route ahead of the truck. It goes out with the lights. */
function ExpectedRoute() {
  const line = useMemo(() => ribbon([new THREE.Vector3(0, 0.05, 4), new THREE.Vector3(0, 0.05, 420)], 0.55), [])
  const material = useMemo(() => {
    const m = routeMaterial('#b3b3b4', 40)
    return m
  }, [])
  useEffect(() => () => { line.geometry.dispose(); material.dispose() }, [line, material])
  useFrame(({ clock, camera }) => {
    const u = material.uniforms, p = journey.phase
    u.uTime!.value = clock.elapsedTime
    u.uOpacity!.value = p < 3 ? 0.75 * smooth(0.9, 1.4, p) * (1 - journey.dark) : 0.5 * smooth(0.05, 0.5, journey.sol)
    ;(u.uColor!.value as THREE.Color).set(p < 3 ? '#b3b3b4' : '#34e08a'); u.uDraw!.value = 420 * (p < 3 ? smooth(0.95, 1.7, p) : smooth(0.05, 1.1, journey.sol)); u.uFade!.value = 420
    mesh.current!.scale.x = 1 + clamp01(camera.position.y / 60) * 2
    mesh.current!.visible = p < 2.5 || journey.act === 3
  })
  const mesh = useRef<THREE.Mesh>(null)
  return <mesh ref={mesh} geometry={line.geometry} material={material} />
}

/** Blender dome and ring, a link up to the satellites, all driven by journey.signal. */
function GpsSignal() {
  const { nodes } = useGLTF(URLS.signal, DRACO)
  const geo = (name: string) => { let g: THREE.BufferGeometry | undefined; nodes[name]?.traverse((o) => { g ??= (o as THREE.Mesh).geometry }); return g }
  const dome = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, uniforms: { uTime: { value: 0 }, uOn: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vN,vV,vP; void main(){ vP=position; vN=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(position,1.); vV=normalize(-m.xyz); gl_Position=projectionMatrix*m; }`,
    fragmentShader: /* glsl */ `uniform float uTime,uOn; varying vec3 vN,vV,vP;
    void main(){ if(vP.y<0.) discard; float rim=pow(1.-abs(dot(normalize(vN),vV)),3.); float t=fract(uTime*.32); float w=smoothstep(.07,0.,abs(vP.y-t))*(1.-t);
      gl_FragColor=vec4(mix(vec3(.01,.42,.16),vec3(.12,.95,.42),rim), (rim*.26+w*.26)*uOn*smoothstep(0.,.05,vP.y));
      #include <colorspace_fragment>
    }`,
  }), [])
  const ring = useMemo(() => { const m = ringMaterial(); m.uniforms.uColor!.value.set('#34e08a'); return m }, []), beam = useMemo(beamMaterial, [])
  useEffect(() => () => { dome.dispose(); ring.dispose(); beam.dispose() }, [dome, ring, beam])
  const root = useRef<THREE.Group>(null), post = useRef<THREE.Mesh>(null), shell = useRef<THREE.Mesh>(null)
  useFrame(({ clock, camera }) => {
    const on = journey.signal
    root.current!.visible = on > 0.004
    dome.uniforms.uTime!.value = ring.uniforms.uTime!.value = beam.uniforms.uTime!.value = clock.elapsedTime
    dome.uniforms.uOn!.value = on; ring.uniforms.uOpacity!.value = on; beam.uniforms.uOpacity!.value = Math.min(1, on * 1.5)
    shell.current!.scale.set(6.4 * (0.6 + on * 0.4), 6.6 * (0.6 + on * 0.4), 11.5 * (0.6 + on * 0.4))
    post.current!.rotation.y = Math.atan2(camera.position.x, camera.position.z - 1)
  })
  return (
    <group ref={root}>
      <mesh ref={shell} geometry={geo('FT_FX_GPS_SIGNAL_V01')} material={dome} position={[0, 0, -5]} />
      <mesh geometry={geo('FT_FX_GPS_RING_V01')} material={ring} position={[0, 0.06, -5]} scale={[24, 1, 24]} />
      <mesh ref={post} material={beam} position={[0, 24, 1]}><planeGeometry args={[0.22, 40]} /></mesh>
    </group>
  )
}

const box = [-1, 1].flatMap((x) => [0, 4].flatMap((y) => [-13.5, 2.8].map((z) => new THREE.Vector3(x * 1.35, y, z))))

/** Fits the on-screen marker to the truck, whatever the camera does. */
function TruckMark() {
  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size }) => {
    const el = mark.el, p = journey.phase
    if (!el) return
    const lock = smooth(4.02, 4.3, p), shown = journey.act >= 2 ? smooth(4.0, 4.1, p) * (1 - smooth(0.1, 0.35, journey.sol)) : 0
    el.style.opacity = shown.toFixed(3)
    if (!shown) return
    let l = 1e9, r = -1e9, t = 1e9, b = -1e9
    for (const c of box) {
      v.copy(c).project(camera)
      const x = ((v.x + 1) / 2) * size.width, y = ((1 - v.y) / 2) * size.height
      l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y)
    }
    const pad = 10 + (1 - lock) * 90, edge = 10
    l = Math.max(edge, l - pad); r = Math.min(size.width - edge, r + pad); t -= pad; b += pad
    el.style.transform = `translate(${l}px, ${t}px)`; el.style.width = `${r - l}px`; el.style.height = `${b - t}px`
    el.dataset.locked = String(lock > 0.95)
  })
  return null
}

/** Section 02. Shares the truck, wet road, lamps, camera and canvas with the rest of the film. */
export function VisibilityScene({ high }: { high: boolean }) {
  const root = useRef<THREE.Group>(null), { tree, city } = useDressing(), tiles = high ? 4 : 3
  useFrame(() => { root.current!.visible = journey.act >= 2 })
  return (
    <group ref={root}>
      <CameraPath />
      <Road tiles={tiles} />
      <Trees parts={tree} perTile={high ? 64 : 40} tiles={tiles} />
      <Skyline parts={city} />
      <ExpectedRoute />
      <GpsSignal />
      <TruckMark />
    </group>
  )
}
for (const url of Object.values(URLS)) useGLTF.preload(url, DRACO)
