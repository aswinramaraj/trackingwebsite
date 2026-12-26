'use client'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { journey } from '@/components/three/journeyState'
import { smooth } from '@/components/three/math'
import { HUB } from './DashboardModel'

const URLS = { room: '/models/FT_ENV_COMMAND_ROOM_V01.glb', wall: '/models/FT_ENV_DISPLAY_WALL_V01.glb' }
const PICTURES = { FT_ENV_DISPLAY_PICTURE_LEFT_V01: '/images/app-vehicles.webp', FT_ENV_DISPLAY_PICTURE_RIGHT_V01: '/images/app-alerts.webp' }
const DRACO = '/draco/', LAYER = 1
/** The story is yellow by now, so the lights of the room are too. */
const GOLD: Record<string, string> = { room_accent: '#ffb81c', room_monitor: '#4a3204', map_route: '#ffc531', map_pin: '#fff6dc' }
const formed = { value: 0 }

/**
 * The room exists only within `formed` metres of the main display, so it grows out of the dashboard.
 * The displays also light it. That light is computed here: adding a real one would rebuild every shader mid-scroll.
 */
function roomMaterial(source: THREE.Material) {
  const m = source.clone() as THREE.MeshStandardMaterial, gold = GOLD[m.name]
  if (gold) { m.color.set('#000'); m.emissive.set(gold) }
  m.onBeforeCompile = (s) => {
    s.uniforms.uFormed = formed
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vRoom;\nvoid main() {').replace('#include <project_vertex>', `#include <project_vertex>\nvRoom = (modelMatrix * vec4(transformed, 1.)).xyz - vec3(0., ${HUB.y}., ${HUB.z}.);`)
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vRoom; uniform float uFormed;\nvoid main() {\nfloat away = length(vRoom); if (away > uFormed) discard;')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        vec3 toLight = normalize(vec3(0., 0., -3.) - vRoom), n = normalize(cross(dFdx(vRoom), dFdy(vRoom)));
        float lit = (abs(dot(n, toLight)) * .8 + .2) * 900. / (900. + away * away);
        gl_FragColor.rgb += diffuseColor.rgb * vec3(.96, .98, 1.) * lit * 2.2 * step(length(emissive), .01);
        if (n.y > .9 || n.y < -.9) gl_FragColor.rgb += vec3(.017, .014, .010) * exp(-abs(vRoom.x) / 16.) * exp(min(0., vRoom.z) / 45.);
        gl_FragColor.rgb += vec3(.8, .42, .03) * exp(-pow((away - uFormed) / 2.4, 2.)) * (1. - smoothstep(90., 150., uFormed));`)
  }
  m.customProgramCacheKey = () => 'room'
  return m
}

/** Section 04. The dashboard from section 03 becomes the main screen of a room above the same city. */
export function CommandCenterScene() {
  const room = useGLTF(URLS.room, DRACO), wall = useGLTF(URLS.wall, DRACO), { gl } = useThree()
  const root = useRef<THREE.Group>(null), asked = useRef(false)
  const { parts, pictures, owned } = useMemo(() => {
    const made = new Map<THREE.Material, THREE.Material>(), pictures: Record<string, THREE.MeshBasicMaterial> = {}
    const parts = [room.scene, wall.scene].map((scene) => {
      const c = scene.clone(true)
      c.traverse((o) => {
        o.layers.set(LAYER)
        const mesh = o as THREE.Mesh
        if (!mesh.isMesh) return
        if (mesh.name in PICTURES) { mesh.material = pictures[mesh.name] = new THREE.MeshBasicMaterial({ color: '#000', toneMapped: false, fog: false }); return }
        const m = mesh.material as THREE.Material
        if (!made.has(m)) made.set(m, roomMaterial(m))
        mesh.material = made.get(m)!
      })
      return c
    })
    return { parts, pictures, owned: [...made.values(), ...Object.values(pictures)] }
  }, [room.scene, wall.scene])
  useEffect(() => () => owned.forEach((m) => { (m as THREE.MeshBasicMaterial).map?.dispose(); m.dispose() }), [owned])

  useFrame(() => {
    const { act, cmd, sol } = journey
    root.current!.visible = act === 3 && cmd > 0.001
    formed.value = 14 + 150 * Math.pow(smooth(0, 0.62, cmd), 1.4)
    if (!asked.current && act === 3 && sol > 1) {
      asked.current = true
      for (const [name, url] of Object.entries(PICTURES)) new THREE.TextureLoader().load(url, (t) => {
        const m = pictures[name]
        if (!m) return
        t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8
        gl.initTexture(t); m.map = t; m.needsUpdate = true
      })
    }
    const on = smooth(0.18, 0.4, cmd)
    for (const m of Object.values(pictures)) { m.color.setScalar(m.map ? 0.85 * on : 0.01); m.visible = cmd > 0.12 } // kept below the main screen
  })
  return <group ref={root} position={[0, HUB.y, HUB.z]}>{parts.map((p, i) => <primitive key={i} object={p} />)}</group>
}
for (const url of Object.values(URLS)) useGLTF.preload(url, DRACO)
