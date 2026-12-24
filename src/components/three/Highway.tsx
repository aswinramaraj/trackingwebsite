'use client'
import { useFrame } from '@react-three/fiber'
import { MeshReflectorMaterial } from '@react-three/drei'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { BLOCK, PERIOD } from './layout'
import { journey } from './journeyState'

const ROAD = 15
const dummy = new THREE.Object3D()

function Dashes() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const n = 60, gap = 9
  useLayoutEffect(() => {
    const m = ref.current!
    let k = 0
    for (const x of [-2.1, 2.1]) for (let i = 0; i < n; i++) {
      dummy.position.set(x, 0.012, (i - n / 2) * gap); dummy.rotation.set(-Math.PI / 2, 0, 0); dummy.scale.set(0.13, 3.4, 1); dummy.updateMatrix(); m.setMatrixAt(k++, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  }, [])
  useFrame(() => { ref.current!.position.z = -(journey.travelled % gap) })
  return <instancedMesh ref={ref} args={[undefined, undefined, n * 2]} frustumCulled={false}><planeGeometry /><meshBasicMaterial color="#a0a0a1" /></instancedMesh>
}

/** Roadside lamps. Two real lights ride with the nearest poles so light sweeps over the trailer. */
function Lamps({ glow }: { glow: THREE.Texture }) {
  const n = 14, gap = BLOCK
  const poles = useRef<THREE.InstancedMesh>(null), group = useRef<THREE.Group>(null)
  const lampMat = useRef<THREE.PointsMaterial>(null)
  const lights = [useRef<THREE.PointLight>(null), useRef<THREE.PointLight>(null)]
  const points = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, i) => [-6.6, 8.1, (i - n / 2) * gap]).flat(), 3))
    return g
  }, [gap])
  useLayoutEffect(() => {
    const m = poles.current!
    for (let i = 0; i < n; i++) {
      const z = (i - n / 2) * gap
      dummy.rotation.set(0, 0, 0)
      dummy.position.set(-9.2, 4.1, z); dummy.scale.set(0.12, 8.2, 0.12); dummy.updateMatrix(); m.setMatrixAt(i * 2, dummy.matrix)
      dummy.position.set(-7.9, 8.2, z); dummy.scale.set(2.7, 0.09, 0.22); dummy.updateMatrix(); m.setMatrixAt(i * 2 + 1, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  }, [gap])
  useFrame(({ camera }) => {
    const off = journey.travelled % gap
    group.current!.position.z = -off
    lampMat.current!.size = 5 + Math.min(1, Math.max(0, camera.position.y - 20) / 120) * 9
    lights[0]!.current!.position.z = -off
    lights[1]!.current!.position.z = gap - off
  })
  return (
    <>
      <group ref={group}>
        <instancedMesh ref={poles} args={[undefined, undefined, n * 2]} frustumCulled={false}><boxGeometry /><meshStandardMaterial color="#282829" metalness={0.6} roughness={0.5} /></instancedMesh>
        <points geometry={points} frustumCulled={false}><pointsMaterial ref={lampMat} map={glow} size={5} color="#ffe2b8" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>
      </group>
      {lights.map((r, i) => <pointLight key={i} ref={r} position={[8.5, 7.4, 0]} color="#ffdcb0" intensity={210} distance={30} decay={1.8} />)}
    </>
  )
}

export function Highway({ glow, reflect }: { glow: THREE.Texture; reflect: boolean }) {
  const targets = useMemo(() => [-0.9, 0.9].map((x) => { const o = new THREE.Object3D(); o.position.set(x * 1.5, 0, 24); return o }), [])
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={0}>
        <planeGeometry args={[ROAD, PERIOD * 2]} />
        {reflect
          ? <MeshReflectorMaterial resolution={512} blur={[260, 60]} mixBlur={1.1} mixStrength={5} mixContrast={1} mirror={0.35} depthScale={0.6} minDepthThreshold={0.3} maxDepthThreshold={1.4} color="#131314" metalness={0} roughness={0.95} />
          : <meshStandardMaterial color="#131314" metalness={0} roughness={0.9} />}
      </mesh>
      {[-1, 1].map((s) => <mesh key={s} rotation-x={-Math.PI / 2} position={[s * 6.4, 0.012, 0]}><planeGeometry args={[0.16, PERIOD * 2]} /><meshBasicMaterial color="#727273" /></mesh>)}
      <group>
        <Dashes />
        <Lamps glow={glow} />
        {targets.map((t, i) => (
          <group key={i}>
            <primitive object={t} />
            <spotLight intensity={130} position={[(i ? 1 : -1) * 0.92, 0.95, 2.7]} target={t} angle={0.5} penumbra={1} distance={60} decay={1.5} color="#ececed" />
          </group>
        ))}
      </group>
    </>
  )
}
