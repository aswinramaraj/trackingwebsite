'use client'
import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, useGLTF } from '@react-three/drei'
import { Suspense, useEffect, useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'

// One pose per topic: [rotX, rotY, rotZ, zoom, shiftX]
export const POSES: [number, number, number, number, number][] = [
  [0.95, -0.35, 0, 1, 0], [0.75, 0.5, 0, 1.25, -0.5], [1.15, -0.9, 0, 1.12, 0.1], [0.55, 0.95, 0, 1.1, -0.45], [1.25, 0.12, 0, 0.92, -0.2],
]

function Device({ pose }: { pose: RefObject<number> }) {
  const { scene } = useGLTF('/models/tracker.glb', '/draco/')
  const model = useMemo(() => scene.clone(true), [scene]), ref = useRef<THREE.Group>(null)
  useEffect(() => {
    model.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (m?.name.startsWith('led_')) m.emissiveIntensity = 0.9
    })
  }, [model])
  useFrame(({ clock, pointer, size }, delta) => {
    const g = ref.current!, target = POSES[pose.current] ?? POSES[0]!, k = 1 - Math.exp(-Math.min(delta, 0.05) * 3.2)
    const fit = Math.min(1, size.width / size.height / 1.25)
    g.rotation.x += (target[0] - pointer.y * 0.1 - g.rotation.x) * k
    g.rotation.y += (target[1] + pointer.x * 0.16 + Math.sin(clock.elapsedTime * 0.4) * 0.05 - g.rotation.y) * k
    g.position.x += (target[4] * fit - g.position.x) * k
    g.scale.setScalar(g.scale.x + (target[3] * fit * 1.12 - g.scale.x) * k)
  })
  return <group ref={ref} rotation={[0.95, -0.35, 0]} scale={0.8}><primitive object={model} position={[-0.25, 0, 0]} /></group>
}

export default function TrackerCanvas({ pose, active }: { pose: RefObject<number>; active: boolean }) {
  return (
    <Canvas aria-hidden frameloop={active ? 'always' : 'never'} dpr={[1, 1.75]} camera={{ position: [0, 0.4, 5], fov: 34 }} gl={{ antialias: true, alpha: true, toneMappingExposure: 1.2 }}>
      <directionalLight position={[3, 5, 4]} intensity={1.3} color="#f0f0f1" />
      <directionalLight position={[-4, 1, -2]} intensity={2.2} color="#3ccb7f" />
      <Suspense fallback={null}>
        <Device pose={pose} />
        <Environment resolution={128} frames={1}>
          <Lightformer intensity={3} position={[0, 4, 2]} scale={[7, 1.4, 1]} rotation-x={Math.PI / 2} />
          <Lightformer intensity={2} position={[-4, 1, 1]} scale={[1, 5, 1]} rotation-y={Math.PI / 2} color="#9be8bf" />
          <Lightformer intensity={1.6} position={[4, 0, 2]} scale={[0.8, 5, 1]} rotation-y={-Math.PI / 2} />
        </Environment>
        <ContactShadows position={[0, -1.35, 0]} opacity={0.6} scale={8} blur={2.6} far={3} color="#070708" />
      </Suspense>
    </Canvas>
  )
}
