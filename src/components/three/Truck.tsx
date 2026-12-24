'use client'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { journey } from './journeyState'

export const TRUCK_URL = '/models/truck.glb'
const DRACO = '/draco/'
const LAMPS: { at: [number, number, number]; size: number; color: string }[] = [
  { at: [0.92, 0.9, 2.56], size: 1.9, color: '#dff1ff' }, { at: [-0.92, 0.9, 2.56], size: 1.9, color: '#dff1ff' },
  { at: [0.98, 0.98, -13.32], size: 1.1, color: '#ff2a1c' }, { at: [-0.98, 0.98, -13.32], size: 1.1, color: '#ff2a1c' },
]

/** Baked-looking contact shadow: a blurred box, far cheaper than a real shadow map. */
function contactTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 512
  const g = c.getContext('2d')!
  g.filter = 'blur(13px)'; g.fillStyle = '#fff'; g.fillRect(27, 26, 74, 460); g.fillRect(27, 26, 74, 460)
  return new THREE.CanvasTexture(c)
}

export function Truck({ glow }: { glow: THREE.Texture }) {
  const { scene } = useGLTF(TRUCK_URL, DRACO)
  const model = useMemo(() => scene.clone(true), [scene])
  const wheels = useMemo(() => {
    const out: { ob: THREE.Object3D; base: THREE.Quaternion; dir: number }[] = []
    model.traverse((o) => { if (/^wheel_\d+$/.test(o.name)) out.push({ ob: o, base: o.quaternion.clone(), dir: o.position.x > 0 ? 1 : -1 }) })
    return out
  }, [model])
  useEffect(() => {
    model.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined
      if (m?.name === 'glass') { m.metalness = 0; m.roughness = 0.16; m.clearcoat = 0; m.specularIntensity = 0.45; m.envMapIntensity = 1.6 }
      if (m?.name === 'paint') { m.color.set('#1d3f66'); m.metalness = 0.4; m.roughness = 0.34 }
      if (m?.name === 'lamp_amber') m.emissiveIntensity = 1.1
      if (m?.name === 'lamp_red') m.emissiveIntensity = 1.6
    })
  }, [model])
  const shadow = useMemo(() => contactTexture(), [])
  const body = useRef<THREE.Group>(null)
  const spin = useMemo(() => new THREE.Quaternion(), [])
  const axis = useMemo(() => new THREE.Vector3(1, 0, 0), [])

  useFrame(({ clock }) => {
    const angle = journey.travelled / 0.52
    for (const w of wheels) w.ob.quaternion.copy(w.base).multiply(spin.setFromAxisAngle(axis, angle * w.dir))
    if (body.current) { // suspension: a few millimetres of life
      const t = clock.elapsedTime
      body.current.position.y = Math.sin(t * 5.1) * 0.006 * journey.speed
      body.current.rotation.z = Math.sin(t * 1.7) * 0.0016 * journey.speed
    }
  })

  return (
    <>
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, -5.4]} renderOrder={1}><planeGeometry args={[4.6, 18.4]} /><meshBasicMaterial map={shadow} color="#000309" transparent depthWrite={false} /></mesh>
    <group ref={body}>
      <primitive object={model} />
      {LAMPS.map((l, i) => (
        <sprite key={i} position={l.at} scale={l.size}>
          <spriteMaterial map={glow} color={l.color} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      ))}
    </group>
    </>
  )
}
useGLTF.preload(TRUCK_URL, DRACO)
