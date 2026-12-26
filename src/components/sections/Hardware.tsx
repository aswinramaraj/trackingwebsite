'use client'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { useTier } from '@/components/three/capability'
import { SceneBoundary } from '@/components/three/SceneBoundary'
import { useNear } from '@/components/ui/useNear'

const TrackerCanvas = dynamic(() => import('@/components/three/TrackerCanvas'), { ssr: false })

const topics = [
  { name: 'GPS positioning', text: 'The tracker reads its position from GPS satellites and reports location, speed, heading and how many satellites it used.' },
  { name: 'Mobile network', text: 'Positions travel over the GSM mobile network to the platform. If coverage drops, late positions are added to the trip history when they arrive.' },
  { name: 'SIM included', text: 'An Airtel IoT SIM is already inside. There is no separate SIM to buy or register.' },
  { name: 'Installation', text: 'It is wired to the vehicle and stays out of sight. Connecting the ignition wire lets the platform tell driving from idling.' },
  { name: 'What the vehicle reports', text: 'Ignition on or off, external power, tracker battery level, signal strength, vibration and power cuts.' },
]

/** The tracker turns to a new pose as each topic reaches the middle of the screen. */
export function Hardware({ heading = true }: { heading?: boolean }) {
  const { ref, near, visible } = useNear<HTMLElement>(), tier = useTier()
  const pose = useRef(0), items = useRef<(HTMLLIElement | null)[]>([]), [active, setActive] = useState(0)
  const live = near && (tier === 'low' || tier === 'high')
  const still = <Image src="/images/tracker.webp" alt="Illustration of the GT06N tracker" fill sizes="(min-width: 768px) 55vw, 100vw" className="object-contain" />

  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { const i = Number((e.target as HTMLElement).dataset.i); pose.current = i; setActive(i) } }), { rootMargin: '-48% 0px -48% 0px' })
    items.current.forEach((el) => el && io.observe(el))
    return () => io.disconnect()
  }, [])

  return (
    <section ref={ref} className="tone-gold bg-panel">
      <div className="shell py-24 md:py-36">
        {heading && <h2 className="title-type max-w-[14ch]">One small device behind it all.</h2>}
        <div className="mt-6 grid md:grid-cols-12 md:gap-10">
          <div className="sticky top-18 z-10 h-[38svh] bg-panel md:top-[12svh] md:col-span-7 md:h-[76svh]">
            <div className="relative h-[calc(100%-3rem)] mask-r-from-85% mask-r-to-100%">{live ? <SceneBoundary fallback={still}><TrackerCanvas pose={pose} active={visible} /></SceneBoundary> : still}</div>
            <p className="label-type absolute bottom-2 text-mute">GT06N tracker. Illustrative 3D model; the supplied unit may look different.</p>
          </div>
          <ol className="md:col-span-5 md:py-[22svh]">
            {topics.map((t, i) => (
              <li key={t.name} data-i={i} ref={(el) => { items.current[i] = el }} className={`flex min-h-[44svh] flex-col justify-center transition-opacity duration-300 md:min-h-[52svh] ${active === i ? '' : 'md:opacity-75'}`}>
                <h3 className="text-[length:var(--text-sub)] leading-tight">{t.name}</h3><p className="mt-4 max-w-[44ch] text-lg text-mute">{t.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
