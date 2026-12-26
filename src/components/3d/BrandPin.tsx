'use client'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { journey } from '@/components/three/journeyState'
import { smooth } from '@/components/three/math'

const URL = '/models/EV_LOGO_PIN_V01.glb', DRACO = '/draco/', AWAY = 6

/** The logo's pin as a real object. It turns once into place beside the name, exactly where the page keeps room for it ([data-pin]). */
export function BrandPin() {
  const { nodes } = useGLTF(URL, DRACO), ref = useRef<THREE.Mesh>(null), slot = useRef<HTMLElement | null>(null)
  const geometry = (nodes.EV_LOGO_PIN as THREE.Mesh).geometry
  const material = useMemo(() => {
    const { map } = (nodes.EV_LOGO_PIN as THREE.Mesh).material as THREE.MeshStandardMaterial
    if (map) map.anisotropy = 8
    // part of its colour is its own light, because every lamp is off while it shows
    return new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.42, roughness: 0.22, metalness: 0, envMapIntensity: 1, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })
  }, [nodes])
  useEffect(() => () => material.dispose(), [material])
  const [v, ahead, turn, axis] = useMemo(() => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Euler()], [])
  useFrame(({ camera, clock, size }) => {
    const p = journey.phase, mesh = ref.current!
    if (!slot.current?.isConnected) slot.current = document.querySelector<HTMLElement>('[data-pin]')
    // the page fades the name in and out; the pin copies it, so the two never part
    const fade = (q: string) => Number(slot.current?.closest<HTMLElement>(q)?.style.opacity || 0)
    const show = journey.act === 2 ? fade('[data-beat]') * fade('[data-logo]') : 0
    mesh.visible = show > 0.005
    if (!mesh.visible) return
    const r = slot.current?.getBoundingClientRect(), cam = camera as THREE.PerspectiveCamera
    if (!r?.height) { mesh.visible = false; return }
    v.set(((r.x + r.width / 2) / size.width) * 2 - 1, 1 - ((r.y + r.height / 2) / size.height) * 2, 0.5).unproject(cam).sub(cam.position).normalize()
    const forward = v.dot(cam.getWorldDirection(ahead))
    mesh.position.copy(cam.position).addScaledVector(v, AWAY / forward)
    mesh.scale.setScalar((2 * AWAY * Math.tan((cam.fov * Math.PI) / 360) * r.height) / size.height / 2.03) // 2.03 = height of the rendered picture in model units
    axis.set(journey.pointerY * -0.12, (1 - smooth(3.04, 3.5, p)) * -Math.PI * 2 + Math.sin(clock.elapsedTime * 0.9) * 0.32 + journey.pointerX * 0.25, 0)
    mesh.quaternion.copy(cam.quaternion).multiply(turn.setFromEuler(axis))
    material.opacity = show
  })
  return <mesh ref={ref} geometry={geometry} material={material} layers={1} frustumCulled={false} renderOrder={1000} />
}
useGLTF.preload(URL, DRACO)
