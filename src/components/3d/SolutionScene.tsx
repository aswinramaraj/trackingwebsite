'use client'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { journey } from '@/components/three/journeyState'
import { clamp01, seeded, smooth } from '@/components/three/math'
import meta from './solution.meta.json'

const URLS = { network: '/models/FT_ENV_CONNECTED_NETWORK_V01.glb', fleet: '/models/FT_VEHICLE_FLEET_V01.glb', display: '/models/FT_ENV_COMMAND_CENTER_V01.glb' }
const DRACO = '/draco/', LAYER = 1 // not drawn in the wet road's reflection
const { tile: TILE, span: SPAN, highway: HIGHWAY } = meta
/** Centre of the dashboard display, where every link ends. The camera path below is built around it. */
export const HUB = { y: 98, z: 60 }
const dummy = new THREE.Object3D(), TAU = Math.PI * 2

// The same curves the Blender script builds the roads from.
const ground = (x: number, f: number) => { const a = (f / 240) * TAU, far = Math.max(0, Math.abs(x) - 230) / 230; return far * (9 + 7 * Math.sin(a + x * 0.021) + 4 * Math.sin(2 * a - x * 0.013)) }
const alongX = (i: number, f: number) => { const r = meta.along[i]!; return r.x + r.a * Math.sin((f / TILE) * TAU + r.p) }
const acrossF = (i: number, x: number) => { const r = meta.across[i]!; return r.f + r.a * smooth(60, 220, Math.abs(x - HIGHWAY)) * Math.sin(x * 0.011 + r.p) }
const acrossH = (x: number, f: number) => ground(x, f) + 7.4 * (1 - smooth(26, 110, Math.abs(x - HIGHWAY)))
const wrap = (v: number, lo: number, size: number) => ((((v - lo) % size) + size) % size) + lo

const reach = { value: 0 }
/** Adds "only exists within reach of the signal" to a standard material, with a bright front as the signal passes. */
function connected(source: THREE.Material) {
  const m = source.clone() as THREE.MeshStandardMaterial
  if (m.name === 'net_edge') { m.emissive.set('#37b6ee'); m.emissiveIntensity = 1.5 }
  if (m.name === 'net_asphalt') { m.emissive.set('#14283f'); m.emissiveIntensity = 0.9 }
  m.onBeforeCompile = (s) => {
    s.uniforms.uReach = reach
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vGround;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.)).xz;')
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vGround; uniform float uReach;\nvoid main() {\nfloat away = length(vGround); if (away > uReach) discard;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb += vec3(.02,.3,.6) * exp(-pow((away-uReach)/7.,2.)) * (1.-smoothstep(260.,520.,uReach));')
  }
  m.customProgramCacheKey = () => 'connected'
  return m
}

/** The wider roads and towns. They were always there; the signal makes them visible. */
function RoadNetwork({ tiles }: { tiles: number }) {
  const { scene } = useGLTF(URLS.network, DRACO), group = useRef<THREE.Group>(null)
  const copies = useMemo(() => {
    const made = new Map<THREE.Material, THREE.Material>()
    const swap = (m: THREE.Material) => { if (!made.has(m)) made.set(m, connected(m)); return made.get(m)! }
    return Array.from({ length: tiles }, (_, i) => {
      const c = scene.clone(true)
      c.position.z = (i - 1) * TILE
      c.traverse((o) => { o.layers.set(LAYER); const mesh = o as THREE.Mesh; if (mesh.isMesh) mesh.material = swap(mesh.material as THREE.Material) })
      return c
    })
  }, [scene, tiles])
  useFrame(() => { group.current!.position.z = -(journey.travelled % TILE); group.current!.visible = journey.reach > 1 && journey.cmd < 1.7 })
  return <group ref={group}>{copies.map((c, i) => <primitive key={i} object={c} />)}</group>
}

type Vehicle = { road: 'highway' | 'along' | 'across'; i: number; dir: 1 | -1; x: number; speed: number; start: number; kind: 0 | 1 | 2; copy: number }
const LO = -380, SIZE = TILE * 2 // vehicles recycle over two road tiles

function makeVehicles(high: boolean): Vehicle[] {
  const r = seeded(31), out: Vehicle[] = []
  const add = (n: number, size: number, v: Omit<Vehicle, 'start' | 'kind'>) => { for (let k = 0; k < n; k++) { const q = r(); out.push({ ...v, start: ((k + 0.15 + r() * 0.6) / n) * size, kind: q < 0.5 ? 0 : q < 0.76 ? 1 : 2 }) } }
  add(high ? 9 : 6, SIZE, { road: 'highway', i: 0, dir: 1, x: -4.3, speed: 23, copy: 0 })
  ;[-12.8, -17, -21.2].forEach((x, k) => add(high ? 9 : 5, SIZE, { road: 'highway', i: 0, dir: -1, x, speed: 22 - k * 3, copy: 0 }))
  meta.along.forEach((_, i) => { for (const dir of [1, -1] as const) add(high ? 9 : 5, SIZE, { road: 'along', i, dir, x: 0, speed: 12 + i, copy: 0 }) })
  meta.across.forEach((_, i) => { for (const dir of [1, -1] as const) for (const copy of [0, 1]) add(high ? 8 : 5, SPAN * 2, { road: 'across', i, dir, x: 0, speed: 13, copy }) })
  return out
}

/** Every link and marker is one instance reading the same two buffers, so the whole fleet costs two draw calls. */
const linkMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  uniforms: { uTime: { value: 0 }, uHub: { value: new THREE.Vector4() }, uSize: { value: new THREE.Vector2(1, 1) }, uWidth: { value: 1.6 }, uOpacity: { value: 1 } },
  vertexShader: /* glsl */ `
  attribute vec3 aAt; attribute vec2 aInfo; uniform vec4 uHub; uniform vec2 uSize; uniform float uWidth; varying float vT,vSide,vShow,vSeed,vNear;
  vec3 path(float t){ vec3 b=vec3(uHub.x+(aInfo.y-.5)*uHub.w,uHub.y,uHub.z), c=vec3(mix(aAt.x,b.x,.22),b.y*.86,mix(aAt.z,b.z,.22)); return mix(mix(aAt,c,t),mix(c,b,t),t); }
  void main(){
    float t=position.x*aInfo.x; vT=t; vSide=position.y; vShow=aInfo.x; vSeed=aInfo.y;
    vec4 a=projectionMatrix*viewMatrix*vec4(path(t),1.), b=projectionMatrix*viewMatrix*vec4(path(t+.01),1.);
    vNear=smoothstep(10.,60.,a.w);
    if(a.w>.3&&b.w>.3){ vec2 d=normalize((b.xy/b.w-a.xy/a.w)*uSize+1e-5); a.xy+=vec2(-d.y,d.x)*position.y*uWidth/uSize*2.*a.w; }
    gl_Position=a;
  }`,
  fragmentShader: /* glsl */ `
  uniform float uTime,uOpacity; varying float vT,vSide,vShow,vSeed,vNear;
  void main(){
    float across=1.-abs(vSide), p=fract(vT*1.4-uTime*.22-vSeed*7.), pulse=smoothstep(.86,.985,p)*smoothstep(1.,.99,p);
    gl_FragColor=vec4(mix(vec3(.008,.26,1.),vec3(.04,.68,1.),vT*.6+pulse*.4)+pulse*.35, across*(.34+pulse*.9)*vNear*uOpacity*smoothstep(0.,.1,vShow));
    #include <colorspace_fragment>
  }`,
})
const markerMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false,
  uniforms: { uTime: { value: 0 }, uDpr: { value: 1 } },
  vertexShader: /* glsl */ `
  attribute vec2 aInfo; uniform float uDpr; varying float vShow,vSeed;
  void main(){ vShow=aInfo.x; vSeed=aInfo.y; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); gl_PointSize=clamp(9500./gl_Position.w,36.,66.)*uDpr*vShow; gl_Position.z-=.0004*gl_Position.w; }`,
  fragmentShader: /* glsl */ `
  uniform float uTime; varying float vShow,vSeed;
  float band(float r,float at,float w){ return smoothstep(w,w*.35,abs(r-at)); }
  void main(){
    if(vShow<.02) discard;
    float r=length(gl_PointCoord*2.-1.), t=fract(uTime*.45+vSeed);
    float dot_=smoothstep(.25,.2,r), ring=band(r,.42,.07), wave=band(r,.42+t*.5,.06)*(1.-t), halo=pow(max(0.,1.-r),1.6)*.75;
    vec3 c=mix(vec3(.008,.26,1.),vec3(.04,.68,1.),clamp(ring+dot_+wave,0.,1.)); c=mix(c,vec3(.85,.97,1.),dot_*.75);
    gl_FragColor=vec4(c,clamp(dot_+ring+wave*.7+halo,0.,1.)*min(1.,vShow*1.5));
    #include <colorspace_fragment>
  }`,
})

function Fleet({ high, glow }: { high: boolean; glow: THREE.Texture }) {
  const { nodes } = useGLTF(URLS.fleet, DRACO), vehicles = useMemo(() => makeVehicles(high), [high]), n = vehicles.length + 1 // + the hero truck
  const bodies = useMemo(() => ['CAR', 'VAN', 'TRUCK'].flatMap((name, kind) => {
    const count = vehicles.filter((v) => v.kind === kind).length, out: { kind: number; count: number; geometry: THREE.BufferGeometry; material: THREE.Material }[] = []
    nodes[`FT_VEHICLE_FLEET_${name}_V01`]?.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) out.push({ kind, count, geometry: m.geometry, material: m.material as THREE.Material }) })
    return out
  }), [nodes, vehicles])
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]), root = useRef<THREE.Group>(null)
  const fx = useMemo(() => {
    const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage), info = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage)
    const steps = 28, pos: number[] = [], index: number[] = []
    for (let i = 0; i <= steps; i++) { pos.push(i / steps, -1, 0, i / steps, 1, 0); if (i) { const k = i * 2; index.push(k - 2, k, k - 1, k - 1, k, k + 1) } }
    const links = new THREE.InstancedBufferGeometry()
    links.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); links.setIndex(index); links.setAttribute('aAt', at); links.setAttribute('aInfo', info); links.instanceCount = n
    const markers = new THREE.BufferGeometry(), where = new THREE.BufferAttribute(at.array, 3).setUsage(THREE.DynamicDrawUsage), about = new THREE.BufferAttribute(info.array, 2).setUsage(THREE.DynamicDrawUsage)
    markers.setAttribute('position', where); markers.setAttribute('aInfo', about)
    const lamps = new THREE.BufferGeometry(), spots = new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage), tint = new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage)
    lamps.setAttribute('position', spots); lamps.setAttribute('color', tint)
    return { at, info, links, markers, where, about, lamps, spots, tint, link: linkMaterial(), marker: markerMaterial(), lamp: new THREE.PointsMaterial({ map: glow, size: 4, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }) }
  }, [n, glow])
  useEffect(() => () => { fx.links.dispose(); fx.markers.dispose(); fx.lamps.dispose(); fx.link.dispose(); fx.marker.dispose(); fx.lamp.dispose() }, [fx])
  useEffect(() => {
    const paints = ['#e8edf2', '#9aa7b4', '#48566a', '#1d3f66', '#c3ccd6'].map((c) => new THREE.Color(c)), r = seeded(5)
    refs.current.forEach((m, k) => { if (m && (bodies[k]!.material as THREE.Material).name === 'fleet_paint') for (let i = 0; i < m.count; i++) m.setColorAt(i, paints[Math.floor(r() * paints.length)]!) })
  }, [bodies])

  useFrame(({ clock, camera, size, gl }) => {
    const { reach: R, sol, travelled } = journey, t = clock.elapsedTime, slot = [0, 0, 0]
    root.current!.visible = journey.act === 3
    if (journey.act !== 3 || journey.cmd > 1.7) { root.current!.visible = false; return }
    const put = (i: number, x: number, y: number, z: number, show: number) => { fx.at.setXYZ(i, x, y, z); fx.info.setXY(i, show, ((i * 0.618) % 1)) }
    put(0, 0, 5.4, -5, smooth(0.08, 0.4, sol))
    vehicles.forEach((v, k) => {
      let x = v.x, y = 0, z = 0, turn = v.dir > 0 ? 0 : Math.PI
      const s = v.start + v.dir * v.speed * t
      if (v.road === 'highway') z = wrap(s - travelled, LO, SIZE)
      else if (v.road === 'along') {
        const a = alongX(v.i, s), slope = (alongX(v.i, s + 1) - a) // left-hand traffic
        x = a + v.dir * 2.2; z = wrap(s - travelled, LO, SIZE); y = ground(a, s) + 0.22; turn += Math.atan(slope)
      } else {
        x = wrap(s, -SPAN, SPAN * 2)
        const f = acrossF(v.i, x), slope = acrossF(v.i, x + 1) - f
        y = acrossH(x, f) + 0.34; z = wrap(f + v.copy * TILE - travelled, LO, SIZE) - v.dir * 2.2; turn = Math.atan2(v.dir, v.dir * slope)
      }
      const away = Math.hypot(x, z), edge = (1 - smooth(395, 430, z)) * smooth(-375, -340, z) * (1 - smooth(SPAN - 30, SPAN - 4, Math.abs(x)))
      const show = smooth(0, 26, R - away) * edge, i = slot[v.kind]!++
      dummy.position.set(x, y, z); dummy.rotation.set(0, turn, 0); dummy.scale.setScalar(Math.max(0.0001, Math.min(1, show * 1.6))); dummy.updateMatrix()
      bodies.forEach((b, q) => { if (b.kind === v.kind) refs.current[q]?.setMatrixAt(i, dummy.matrix) })
      const long = v.kind === 2 ? 2.7 : v.kind === 1 ? 2.8 : 2.3, tail = v.kind === 2 ? 12.7 : long, sx = Math.sin(turn), sz = Math.cos(turn), l = k * 2
      fx.spots.setXYZ(l, x + sx * long, y + 0.8, z + sz * long); fx.tint.setXYZ(l, 0.8 * show, 0.9 * show, show)
      fx.spots.setXYZ(l + 1, x - sx * tail, y + 0.9, z - sz * tail); fx.tint.setXYZ(l + 1, 0.75 * show, 0.06 * show, 0.04 * show)
      put(k + 1, x, y + (v.kind === 2 ? 6 : 4), z, show)
    })
    for (const m of refs.current) if (m) m.instanceMatrix.needsUpdate = true
    fx.at.needsUpdate = fx.info.needsUpdate = fx.where.needsUpdate = fx.about.needsUpdate = fx.spots.needsUpdate = fx.tint.needsUpdate = true
    const tall = size.width / size.height < 0.95, open = smooth(2.75, 3.25, sol), u = fx.link.uniforms
    u.uTime!.value = fx.marker.uniforms.uTime!.value = t
    // the links gather at one point in the sky, then along the lower edge of the dashboard once it opens
    ;(u.uHub!.value as THREE.Vector4).set(0, HUB.y - (tall ? 22 : 15) * open - 0.6 * open, HUB.z + 0.4, (tall ? 18 : 34) * open)
    ;(u.uSize!.value as THREE.Vector2).set(size.width, size.height)
    u.uWidth!.value = tall ? 1.1 : 1.4; u.uOpacity!.value = 0.42 + 0.2 * smooth(2.65, 3, sol)
    u.uOpacity!.value *= 1 - smooth(0.02, 0.4, journey.cmd) // the room's floor closes over them
    fx.marker.uniforms.uDpr!.value = gl.getPixelRatio() * (tall ? 0.8 : 1)
    fx.lamp.size = 3 + clamp01((camera.position.y - 20) / 120) * 5
  })
  return (
    <group ref={root}>
      {bodies.map((b, i) => <instancedMesh key={`${i}-${b.count}`} ref={(m) => { refs.current[i] = m }} args={[b.geometry, b.material, b.count]} layers={LAYER} frustumCulled={false} />)}
      <points geometry={fx.lamps} material={fx.lamp} layers={LAYER} frustumCulled={false} />
      <mesh geometry={fx.links} material={fx.link} layers={LAYER} frustumCulled={false} renderOrder={4} />
      <points geometry={fx.markers} material={fx.marker} layers={LAYER} frustumCulled={false} renderOrder={5} />
    </group>
  )
}

/** The front of the signal, travelling outwards over the ground. */
function SignalFront() {
  const ref = useRef<THREE.Mesh>(null)
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uReach: reach },
    vertexShader: /* glsl */ `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */ `uniform float uReach; varying vec2 vP;
    void main(){ float d=length(vP)-uReach, w=1.2+uReach*.012; float a=(exp(-pow(d/w,2.))*.75+step(d,0.)*exp(d/(10.+uReach*.12))*.16)*(1.-smoothstep(260.,500.,uReach))*smoothstep(1.,12.,uReach);
      if(a<.003) discard; gl_FragColor=vec4(.02,.5,1.,a);
      #include <colorspace_fragment>
    }`,
  }), [])
  useEffect(() => () => material.dispose(), [material])
  useFrame(() => { ref.current!.visible = journey.reach > 1 && journey.reach < 505 })
  return <mesh ref={ref} material={material} rotation-x={-Math.PI / 2} position-y={0.4} layers={LAYER}><planeGeometry args={[1100, 1100]} /></mesh>
}

/** The display from Blender with the real dashboard on it. The picture is only fetched once the visitor is on their way. */
function Dashboard() {
  const { nodes } = useGLTF(URLS.display, DRACO), { gl } = useThree(), root = useRef<THREE.Group>(null)
  const asked = useRef(false), wide = useRef<THREE.Group>(null), tall = useRef<THREE.Group>(null)
  const mats = useMemo(() => [0, 1].map(() => new THREE.MeshBasicMaterial({ color: '#000', toneMapped: false, fog: false })), [])
  useEffect(() => () => mats.forEach((m) => { m.map?.dispose(); m.dispose() }), [mats])
  const mesh = (name: string) => { let found: THREE.Mesh | undefined; nodes[name]?.traverse((o) => { if ((o as THREE.Mesh).isMesh) found ??= o as THREE.Mesh }); return found }
  useFrame(({ size }) => {
    const portrait = size.width / size.height < 0.95, { act, sol } = journey, open = smooth(2.76, 3.2, sol)
    if (!asked.current && act >= 2) {
      asked.current = true
      ;['/images/app-dashboard.webp', '/images/app-map-phone.webp'].forEach((url, i) => {
        if ((i === 1) !== portrait) return
        new THREE.TextureLoader().load(url, (t) => {
          t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8
          gl.initTexture(t); mats[i]!.map = t; mats[i]!.needsUpdate = true
        })
      })
    }
    root.current!.visible = act === 3 && open > 0.002
    root.current!.scale.set(0.2 + 0.8 * open, Math.max(0.01, open), 1)
    wide.current!.visible = !portrait; tall.current!.visible = portrait
    for (const m of mats) m.color.setScalar(m.map ? smooth(2.78, 2.98, sol) : 0.01)
  })
  const part = (name: string, i: number, ref: typeof wide) => (
    <group ref={ref}>
      <mesh geometry={mesh(`FT_ENV_COMMAND_${name}_V01`)?.geometry} material={mesh(`FT_ENV_COMMAND_${name}_V01`)?.material} layers={LAYER} />
      <mesh geometry={mesh(`FT_ENV_SCREEN_${name}_V01`)?.geometry} material={mats[i]} layers={LAYER} />
    </group>
  )
  return <group ref={root} position={[0, HUB.y, HUB.z]}>{part('WIDE', 0, wide)}{part('TALL', 1, tall)}</group>
}

/** Section 03. Continues on the same highway, with the same truck, in the same canvas as section 02. */
export function SolutionScene({ high, glow }: { high: boolean; glow: THREE.Texture }) {
  useFrame(() => { reach.value = journey.reach })
  return <><RoadNetwork tiles={high ? 4 : 3} /><SignalFront /><Fleet high={high} glow={glow} /><Dashboard /></>
}
for (const url of Object.values(URLS)) useGLTF.preload(url, DRACO)
