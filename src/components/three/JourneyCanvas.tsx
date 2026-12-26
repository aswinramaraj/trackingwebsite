'use client'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { EARTH, Earth, geo, PLACES, RADIUS } from './Earth'
import { glowTexture } from './glsl'
import { Highway } from './Highway'
import { rig, VisibilityScene } from '@/components/3d/VisibilityScene'
import { SolutionScene } from '@/components/3d/SolutionScene'
import { BrandPin } from '@/components/3d/BrandPin'
import { CommandCenterScene } from '@/components/3d/CommandCenterScene'
import commandShots from '@/components/3d/command.meta.json'
import { BLACKOUT, command, gap, solution } from '@/components/3d/story'
import { journey, mark, placeEls } from './journeyState'
import { clamp01, sampleShots, seeded, smooth, type Shot } from './math'
import { Truck } from './Truck'
import { Veil } from './Veil'

// Act three, in phases of `solution`. The first shot is the last frame of act two; the last ones face the dashboard at HUB.
const WIDE: Shot[] = [
  { p: 0, pos: [14.5, 10, 10.5], look: [0, 1.6, -5], fov: 38 },
  { p: 1, pos: [9, 6.4, 17], look: [0, 1.9, -3], fov: 38 },
  { p: 1.75, pos: [-6, 7.5, 18], look: [0, 1.8, -4], fov: 40 },
  { p: 2.15, pos: [-34, 66, 6], look: [0, 0, 6], fov: 44 },
  { p: 2.6, pos: [-30, 232, -70], look: [-6, 0, 40], fov: 46 },
  { p: 2.85, pos: [-6, 196, -124], look: [0, 44, 56], fov: 44 },
  { p: 3.12, pos: [30, 116, -34], look: [0, 95, 60], fov: 38 },
  { p: 3.45, pos: [34, 103, -18], look: [0, 97.5, 60], fov: 38 },
  { p: 4, pos: [27, 101, -22], look: [0, 97.5, 60], fov: 38 },
  { p: 5, pos: [-20, 99, -24], look: [0, 97.5, 60], fov: 38 },
  { p: 6, pos: [0, 97.5, -13], look: [0, 97.5, 60], fov: 38 },
]
const TALL: Shot[] = [
  { p: 0, pos: [19.14, 12.7, 15.46], look: [0, 1.6, -5], fov: 50 },
  { p: 1, pos: [12, 8, 22], look: [0, 1.9, -4], fov: 50 },
  { p: 1.75, pos: [-7, 9.5, 24], look: [0, 1.8, -5], fov: 52 },
  { p: 2.15, pos: [-30, 84, 0], look: [0, 0, 4], fov: 54 },
  { p: 2.6, pos: [-14, 250, -70], look: [0, 0, 36], fov: 54 },
  { p: 2.85, pos: [-4, 210, -124], look: [0, 40, 56], fov: 54 },
  { p: 3.12, pos: [18, 114, -36], look: [0, 95, 60], fov: 50 },
  { p: 3.45, pos: [23, 103, -22], look: [0, 101.5, 60], fov: 50 },
  { p: 4, pos: [17, 102, -24], look: [0, 101.5, 60], fov: 50 },
  { p: 5, pos: [-13, 98.5, -22], look: [0, 97.5, 60], fov: 50 },
  { p: 6, pos: [0, 98.5, -27], look: [0, 97.5, 60], fov: 50 },
]

const ROOM = commandShots as unknown as { wide: Shot[]; tall: Shot[] } // from Blender; starts on the last frame above

const side = new THREE.Vector3(), up = new THREE.Vector3(), dir = new THREE.Vector3()

/** Act one: from orbit down to the lights of Coimbatore. Height falls exponentially so the zoom feels even. */
function flyOverEarth(cam: THREE.PerspectiveCamera, look: THREE.Vector3, s: number, t: number, tall: boolean) {
  const india = smooth(0, 0.36, s), city = smooth(0.46, 0.8, s), dive = Math.pow(clamp01(s), 1.25)
  const far = tall ? 400 : 262, height = far * Math.pow(3.2 / far, dive)
  geo(16 + 5.5 * india - 10.4832 * city, 56 + 24 * india - 3.0442 * city + Math.sin(t * 0.06) * 5 * (1 - india), dir)
  cam.position.copy(dir).multiplyScalar(RADIUS + height).add(EARTH)
  side.crossVectors(cam.up, dir).normalize(); up.crossVectors(dir, side)
  // start with the globe beside the headline (below it on phones), then centre it
  const off = 1 - smooth(0.02, 0.4, s)
  look.copy(EARTH).addScaledVector(side, (tall ? 0 : -78) * off + journey.pointerX * 3 * off).addScaledVector(up, (tall ? 38 : 6) * off)
  cam.fov = tall ? 46 : 40
}

/** Owns the timeline: smooths scroll, moves the road, flies the camera. */
function Director() {
  const { camera, scene } = useThree()
  const look = useMemo(() => new THREE.Vector3(), []), fogNear = useMemo(() => new THREE.Color('#0f0f10'), [])
  useEffect(() => { camera.layers.enable(1) }, [camera]) // see NO_REFLECTION in VisibilityScene
  useEffect(() => { scene.background = fogNear; scene.fog = new THREE.FogExp2(fogNear, 0.02); return () => { scene.fog = null } }, [scene, fogNear])
  useEffect(() => {
    const move = (e: PointerEvent) => { journey.pointerX = (e.clientX / innerWidth) * 2 - 1; journey.pointerY = 1 - (e.clientY / innerHeight) * 2 }
    addEventListener('pointermove', move, { passive: true })
    return () => removeEventListener('pointermove', move)
  }, [])
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const j = journey, cam = camera as THREE.PerspectiveCamera, { width, height } = state.size, tall = width / height < 0.95, t = state.clock.elapsedTime
    if (j.y < 0) j.y = j.target // reloads and back navigation resume in place
    j.y += (j.target - j.y) * (1 - Math.exp(-dt * 6))
    j.act = j.y < j.land ? 1 : j.y < j.fleet ? 2 : 3
    j.space = clamp01(j.y / j.land)
    j.phase = j.act === 1 ? 0 : gap.phaseAt((j.y - j.land) / (j.fleet - j.land))
    j.sol = j.act === 3 ? solution.phaseAt((j.y - j.fleet) / (j.room - j.fleet)) : 0
    j.cmd = j.act === 3 ? command.phaseAt((j.y - j.room) / (j.end - j.room)) : 0
    const ph = j.phase, so = j.sol
    j.dark = clamp01(j.dark + (j.act === 2 && ph >= BLACKOUT ? dt / 0.45 : -dt / 0.3))
    j.reveal = j.act === 1 ? 0 : smooth(4.02, 4.5, ph)
    j.signal = j.act === 1 ? 0 : smooth(4.02, 4.4, ph) * (1 - smooth(1.7, 2.1, so))
    j.reach = 540 * Math.pow(clamp01((so - 1.72) / 0.95), 1.7)
    let shift = 0, drop = 0

    if (j.act === 1) flyOverEarth(cam, look, j.space, t, tall)
    else {
      j.travelled += 19 * dt
      const fog = scene.fog as THREE.FogExp2, text = smooth(1.02, 1.3, ph) * (1 - smooth(4.95, 5.2, so)), sway = 1 - smooth(1.8, 2.4, so)
      if (j.act === 2) {
        cam.fov = rig.sample?.(ph, cam.position, look) ?? 40
        if (tall) { cam.position.sub(look).multiplyScalar(1.32).add(look); cam.fov += 12 }
        fog.density = 0.0022 + 0.0058 * smooth(0.5, 1.4, ph)
      } else {
        cam.fov = j.cmd > 0 ? sampleShots(tall ? ROOM.tall : ROOM.wide, j.cmd, cam.position, look) : sampleShots(tall ? TALL : WIDE, so, cam.position, look)
        fog.density = 0.008 - 0.0064 * smooth(1.7, 2.3, so)
      }
      cam.position.x += (Math.sin(t * 0.31) * 0.14 + j.pointerX * 0.3) * (sway + 0.6)
      cam.position.y += (Math.sin(t * 0.43) * 0.05 + j.pointerY * 0.12) * (sway + 0.6)
      // slide the picture away from the text: right on wide screens, down on phones; up again for the closing line
      if (tall) drop = 0.13 * text + 0.045 * smooth(3, 3.3, so) * text - 0.07 * smooth(5, 5.3, so) * (1 - smooth(1.05, 1.6, j.cmd))
      else { shift = (0.17 + 0.04 * smooth(3.6, 3.9, ph) - 0.09 * smooth(1.9, 2.2, so) + 0.108 * smooth(3, 3.3, so)) * text; drop = -0.075 * smooth(5, 5.3, so) * (1 - smooth(1.05, 1.6, j.cmd)) }
    }
    if (shift || drop) cam.setViewOffset(width, height, -shift * width, -drop * height, width, height)
    else if (cam.view?.enabled) cam.clearViewOffset()
    cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
  }, -1)
  return null
}

function Dust({ count, glow }: { count: number; glow: THREE.Texture }) {
  const ref = useRef<THREE.Group>(null)
  const geometry = useMemo(() => {
    const r = seeded(5), g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [(r() - 0.5) * 26, 0.2 + r() * 7, (r() - 0.5) * 60]).flat(), 3))
    return g
  }, [count])
  useFrame(() => { ref.current!.position.z = -((journey.travelled * 0.9) % 60); ref.current!.visible = journey.phase > 0.8 && journey.sol < 2 })
  return <group ref={ref}>{[0, 60].map((z) => <points key={z} geometry={geometry} position-z={z}><pointsMaterial map={glow} size={0.07} color="#e9e4d8" transparent opacity={0.55} depthWrite={false} /></points>)}</group>
}

function World({ high }: { high: boolean }) {
  const root = useRef<THREE.Group>(null), { gl, scene, camera } = useThree()
  const sky = useRef<THREE.HemisphereLight>(null), moon = useRef<THREE.DirectionalLight>(null), signalLight = useRef<THREE.PointLight>(null)
  useFrame(() => {
    const { act, signal, sol } = journey
    root.current!.visible = act > 1
    // the world brightens as it connects
    sky.current!.intensity = 0.55 + 0.75 * smooth(0.2, 2.4, sol); moon.current!.intensity = 0.8 + 0.7 * smooth(1.6, 2.6, sol)
    signalLight.current!.intensity = 60 * signal
  })
  // Compile and upload the later acts while the visitor is still looking at Earth, so the landing does not stutter.
  const warm = useRef<'wait' | 'ready' | 'done'>('wait')
  useEffect(() => {
    const timer = setTimeout(() => {
      const g = root.current
      if (!g) return
      const was = g.visible
      g.visible = true
      const ready = () => { if (warm.current === 'wait') warm.current = 'ready' }
      gl.compileAsync(scene, camera).then(ready, ready)
      g.visible = was
    }, 600)
    return () => clearTimeout(timer)
  }, [gl, scene, camera])
  useFrame(() => {
    if (warm.current !== 'ready') return
    warm.current = 'done'
    if (journey.act !== 1) return
    // One hidden draw of everything. The normal draw of this same frame replaces it before anything is shown.
    const changed: [THREE.Object3D, boolean, boolean][] = []
    root.current!.traverse((o) => { changed.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false })
    gl.render(scene, camera)
    for (const [o, v, c] of changed) { o.visible = v; o.frustumCulled = c }
  })
  const glow = useMemo(glowTexture, [])
  useEffect(() => () => glow.dispose(), [glow])
  return (
    <group ref={root}>
      <hemisphereLight ref={sky} args={['#818182', '#131314', 0.55]} />
      <directionalLight ref={moon} position={[16, 7, 14]} intensity={0.8} color="#d4d4d5" />
      <directionalLight position={[-14, 9, -10]} intensity={0.9} color="#cfe4ff" />
      <Truck glow={glow} />
      <Highway glow={glow} reflect={high} />
      <pointLight ref={signalLight} position={[5.5, 6.5, 3]} intensity={0} distance={34} decay={1.7} color="#ffb640" />
      <VisibilityScene high={high} />
      <SolutionScene high={high} glow={glow} />
      <CommandCenterScene />
      <BrandPin />
      <Dust glow={glow} count={high ? 420 : 160} />
      <Environment resolution={128} frames={1}>
        <color attach="background" args={['#151516']} />
        <Lightformer form="rect" intensity={5} position={[7, 4.6, 2]} scale={[16, 1.1, 1]} rotation-y={-Math.PI / 2} color="#e4e4e5" />
        <Lightformer form="rect" intensity={1.6} position={[0, 9, 0]} scale={[3, 18, 1]} rotation-x={Math.PI / 2} color="#eaeaeb" />
        <Lightformer form="rect" intensity={1.4} position={[-7, 3, -4]} scale={[1, 14, 1]} rotation-y={Math.PI / 2} color="#5fb0ff" />
        <Lightformer form="rect" intensity={0.9} position={[2, 2.4, 10]} scale={[10, 0.5, 1]} rotation-y={Math.PI} color="#ffffff" />
      </Environment>
    </group>
  )
}

export default function JourneyCanvas({ tier, active, onReady, onLost }: { tier: 'low' | 'high'; active: boolean; onReady: () => void; onLost: () => void }) {
  const [high, setHigh] = useState(tier === 'high'), full = tier === 'high' ? 1.75 : 1.4, [dpr, setDpr] = useState(full)
  // sustained frames under 40 fps: lower the resolution first, then drop the reflections
  const slower = () => (dpr > 1 ? setDpr(1) : setHigh(false))
  return (
    <>
    <Canvas
      aria-hidden
      frameloop={active ? 'always' : 'never'}
      dpr={[1, dpr]}
      camera={{ position: [6.4, 1.25, 10.6], fov: 36, near: 0.3, far: 1000 }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.15 }}
      onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', onLost, { once: true })}
    >
      <PerformanceMonitor bounds={() => [40, 1000]} onDecline={slower} />
      <Director />
      <Earth tier={tier} onReady={onReady} />
      <Suspense fallback={null}><World high={high} /></Suspense>
      <Veil />
    </Canvas>
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div ref={(el) => { mark.el = el }} style={{ opacity: 0 }} className="tone-gold group absolute top-0 left-0">
        {['top-0 left-0 border-t-2 border-l-2', 'top-0 right-0 border-t-2 border-r-2', 'bottom-0 left-0 border-b-2 border-l-2', 'right-0 bottom-0 border-r-2 border-b-2'].map((c) => <span key={c} className={`absolute size-6 border-signal md:size-9 ${c}`} />)}
        <span className="label-type absolute bottom-full left-0 mb-3 flex items-center gap-2.5 bg-coal/85 px-3 py-1.5 whitespace-nowrap text-signal-soft opacity-0 transition-opacity duration-200 group-data-[locked=true]:opacity-100"><span className="size-2 rounded-full bg-brand" />Truck located</span>
      </div>
      {PLACES.map((p, i) => (
        <div key={p.name} ref={(el) => { placeEls[i] = el }} style={{ opacity: 0 }} className="absolute top-0 left-0">
          <span className="absolute size-3 -translate-1/2 rounded-full border-2 border-signal bg-coal" /><span className="absolute size-9 -translate-1/2 rounded-full border border-signal/60" />
          <span className="absolute top-7 -translate-x-1/2 bg-coal/80 px-4 py-2 whitespace-nowrap md:top-0 md:left-9 md:translate-x-0 md:-translate-y-1/2"><span className="block font-display text-2xl leading-tight md:text-4xl">{p.name}</span>{p.note && <span className="label-type text-signal-soft">{p.note}</span>}</span>
        </div>
      ))}
    </div>
    </>
  )
}
