'use client'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { journey, placeEls } from './journeyState'
import { clamp01, seeded, smooth } from './math'

/** The Earth sits far above the highway, so both acts share one scene and one camera. */
export const EARTH = new THREE.Vector3(0, 3000, 0)
export const RADIUS = 100

/** Unit vector for a latitude and longitude, matching SphereGeometry's texture mapping. */
export function geo(lat: number, lon: number, out = new THREE.Vector3()) {
  const phi = THREE.MathUtils.degToRad(90 - lat), theta = THREE.MathUtils.degToRad(lon + 180)
  return out.set(-Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta))
}

/**
 * Labels only: no border is drawn. India's boundaries differ between datasets, and the
 * city lights already show the country. `from`/`to` are positions in act one.
 */
export const PLACES = [
  { name: 'India', note: '', lat: 21.5, lon: 79, from: 0.24, to: 0.56 },
  { name: 'Coimbatore', note: '11.0168° N, 76.9558° E', lat: 11.0168, lon: 76.9558, from: 0.68, to: 0.97 },
]

const vertexShader = /* glsl */ `
varying vec2 vUv; varying vec3 vN; varying vec3 vView;
void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vView=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`

const surface = /* glsl */ `
uniform sampler2D uNight,uDay,uIndia,uSouth; uniform vec4 uIndiaBox,uSouthBox; uniform float uIndiaOn,uSouthOn; uniform vec3 uSun;
varying vec2 vUv; varying vec3 vN; varying vec3 vView;
// lays a sharper regional image over the globe with feathered edges
vec3 patchIn(vec3 base, sampler2D t, vec4 box, float on){
  vec2 p=(vUv-box.xy)/(box.zw-box.xy); vec2 e=smoothstep(0.,.08,p)*smoothstep(0.,.08,1.-p);
  return mix(base, texture2D(t,clamp(p,0.,1.)).rgb, e.x*e.y*on);
}
void main(){
  vec3 n=texture2D(uNight,vUv).rgb;
  n=patchIn(n,uIndia,uIndiaBox,uIndiaOn); n=patchIn(n,uSouth,uSouthBox,uSouthOn);
  float lights=pow(clamp((n.r-n.b*.55)*1.15,0.,1.),.85);
  float land=clamp(n.b*3.,0.,1.);
  vec3 night=vec3(.006,.006,.007)+land*vec3(.05,.045,.045)+lights*mix(vec3(1.,.5,.16),vec3(1.,.86,.62),lights)*1.15;
  float sun=dot(vN,uSun);
  vec3 day=mix(vec3(dot(texture2D(uDay,vUv).rgb,vec3(.3,.6,.1))),texture2D(uDay,vUv).rgb,.35)*vec3(1.05,.97,.94)*(.12+max(sun,0.)*1.25);
  vec3 c=mix(night,day,smoothstep(-.06,.22,sun));
  float rim=pow(1.-max(dot(vN,vView),0.),4.5);
  c+=vec3(.07,.42,.2)*rim*(.22+.95*smoothstep(-.35,.5,sun));
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

const halo = /* glsl */ `
uniform vec3 uSun; uniform float uOpacity; varying vec3 vN; varying vec3 vView;
void main(){
  float d=dot(-vN,vView); float a=pow(clamp(d*2.9,0.,1.),3.2);
  gl_FragColor=vec4(mix(vec3(.04,.5,.22),vec3(.55,1.,.74),smoothstep(0.,.8,dot(vN,uSun))), a*(.22+.6*smoothstep(-.4,.5,dot(vN,uSun)))*uOpacity);
  #include <colorspace_fragment>
}`

/** Bounds in texture coordinates from [west, south, east, north] degrees. */
const box = (w: number, s: number, e: number, n: number) => new THREE.Vector4((w + 180) / 360, (s + 90) / 180, (e + 180) / 360, (n + 90) / 180)

function Satellites() {
  const refs = useRef<(THREE.Group | null)[]>([])
  const group = useRef<THREE.Group>(null)
  const orbits = useMemo(() => [{ r: 142, tilt: [0.9, 0.3], speed: 0.1 }, { r: 150, tilt: [-0.75, 0.9], speed: -0.08 }, { r: 158, tilt: [0.2, -0.6], speed: 0.07 }], [])
  const mats = useMemo(() => orbits.map(() => new THREE.LineBasicMaterial({ color: '#5cb088', transparent: true, depthWrite: false })), [orbits])
  const rings = useMemo(() => orbits.map((o, i) => new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(new THREE.EllipseCurve(0, 0, o.r, o.r).getPoints(160).map((p) => new THREE.Vector3(p.x, 0, p.y))), mats[i])), [orbits, mats])
  useEffect(() => () => { rings.forEach((r) => r.geometry.dispose()); mats.forEach((m) => m.dispose()) }, [rings, mats])
  useFrame(({ clock }) => {
    const fade = 1 - smooth(0.12, 0.4, journey.space)
    group.current!.visible = fade > 0.01
    mats.forEach((m) => { m.opacity = 0.26 * fade })
    refs.current.forEach((g, i) => { if (g) { g.rotation.y = clock.elapsedTime * orbits[i]!.speed + i * 2; g.scale.setScalar(1) } })
  })
  return (
    <group ref={group}>
      {orbits.map((o, i) => (
        <group key={i} rotation={[o.tilt[0]!, 0, o.tilt[1]!]}>
          <primitive object={rings[i]!} />
          <group ref={(g) => { refs.current[i] = g }}>
            {[0, 2.1, 4.2].map((a) => <mesh key={a} position={[Math.cos(a) * o.r, 0, Math.sin(a) * o.r]}><sphereGeometry args={[0.85, 12, 12]} /><meshBasicMaterial color="#dffbec" fog={false} toneMapped={false} /></mesh>)}
          </group>
        </group>
      ))}
    </group>
  )
}

export function Earth({ tier, onReady }: { tier: 'low' | 'high'; onReady: () => void }) {
  const { gl } = useThree()
  const root = useRef<THREE.Group>(null), frames = useRef(0), loaded = useRef(false), patches = useRef({ india: 0, south: 0 })
  const { ground, air, stars } = useMemo(() => {
    const sun = geo(12, 178), blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)
    blank.needsUpdate = true
    const ground = new THREE.ShaderMaterial({ vertexShader, fragmentShader: surface, uniforms: {
      uNight: { value: blank }, uDay: { value: blank }, uIndia: { value: blank }, uSouth: { value: blank }, uIndiaOn: { value: 0 }, uSouthOn: { value: 0 },
      uIndiaBox: { value: box(64, 4, 100, 40) }, uSouthBox: { value: box(73.5, 7.5, 80.5, 14.5) }, uSun: { value: sun } } })
    const air = new THREE.ShaderMaterial({ vertexShader, fragmentShader: halo, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uSun: { value: sun }, uOpacity: { value: 1 } } })
    const r = seeded(31), p: number[] = [], c: number[] = [], v = new THREE.Vector3()
    for (let i = 0; i < 1500; i++) { v.set(r() - 0.5, r() - 0.5, r() - 0.5).setLength(480); p.push(v.x, v.y, v.z); const b = 0.15 + r() ** 4 * 0.85; c.push(b * 0.85, b * 0.95, b) }
    const stars = new THREE.BufferGeometry(); stars.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); stars.setAttribute('color', new THREE.Float32BufferAttribute(c, 3))
    return { ground, air, stars }
  }, [])

  useEffect(() => {
    let live = true
    const textures: THREE.Texture[] = [], loader = new THREE.TextureLoader(), u = ground.uniforms
    const load = async (url: string) => {
      const t = await loader.loadAsync(url)
      if (!live) { t.dispose(); return t }
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy()); textures.push(t)
      gl.initTexture(t) // upload now, not in the middle of the zoom
      return t
    }
    void (async () => {
      try {
        const [night, day] = await Promise.all([load(tier === 'high' ? '/earth/night.webp' : '/earth/night-2k.webp'), load('/earth/day.webp')])
        if (!live) return
        u.uNight!.value = night; u.uDay!.value = day; loaded.current = true
        // the close-ups are only needed further down, so they never delay the first view
        const [india, south] = await Promise.all([load('/earth/india.webp'), load('/earth/south.webp')])
        if (!live) return
        u.uIndia!.value = india; u.uSouth!.value = south; patches.current = { india: 1, south: 1 }
      } catch (e) { console.warn('Earth imagery unavailable', e) } // the still image stays visible
    })()
    return () => { live = false; textures.forEach((t) => t.dispose()) }
  }, [gl, ground, tier])
  useEffect(() => () => { ground.dispose(); air.dispose(); stars.dispose() }, [ground, air, stars])

  const at = useMemo(() => new THREE.Vector3(), []), normal = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size }, delta) => {
    const s = journey.space, on = s < 1
    root.current!.visible = on
    if (loaded.current && ++frames.current === 3) onReady()
    const u = ground.uniforms, k = 1 - Math.exp(-delta * 4)
    u.uIndiaOn!.value += (patches.current.india - u.uIndiaOn!.value) * k
    u.uSouthOn!.value += (patches.current.south * smooth(0.5, 0.68, s) - u.uSouthOn!.value) * k
    air.uniforms.uOpacity!.value = 1 - smooth(0.45, 0.7, s)
    PLACES.forEach((place, i) => {
      const el = placeEls[i]
      if (!el) return
      geo(place.lat, place.lon, normal)
      at.copy(normal).multiplyScalar(RADIUS).add(EARTH)
      const facing = clamp01(normal.dot(at.clone().sub(camera.position).normalize()) * -6)
      at.project(camera)
      el.style.opacity = String(on ? facing * smooth(place.from, place.from + 0.08, s) * (1 - smooth(place.to - 0.07, place.to, s)) : 0)
      el.style.transform = `translate(${((at.x + 1) / 2) * size.width}px, ${((1 - at.y) / 2) * size.height}px)`
    })
  })

  return (
    <group ref={root} position={EARTH}>
      <mesh material={ground}><sphereGeometry args={[RADIUS, 192, 128]} /></mesh>
      <mesh material={air} scale={1.065}><sphereGeometry args={[RADIUS, 96, 64]} /></mesh>
      <points geometry={stars}><pointsMaterial size={1.7} sizeAttenuation={false} vertexColors transparent depthWrite={false} fog={false} toneMapped={false} /></points>
      <Satellites />
    </group>
  )
}
