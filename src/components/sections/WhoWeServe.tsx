'use client'
import { useGSAP } from '@gsap/react'
import { Bell, Check, MapPin } from 'lucide-react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import { useRef, useState, type FocusEvent, type ReactNode } from 'react'
import type { Progress } from '@/components/3d/ServeCanvas'
import { serve, serveCopy as copy } from '@/components/3d/story'
import { useTier } from '@/components/three/capability'
import { SceneBoundary } from '@/components/three/SceneBoundary'
import { ButtonLink, DemoBadge } from '@/components/ui'
import { useNear, useSettled } from '@/components/ui/useNear'
import { statusMeta, vehicles, type Status } from '@/lib/demo/fleet'
import { Beat, Pane, Still, Words, useBeats } from './film'

gsap.registerPlugin(useGSAP, ScrollTrigger)
const ServeCanvas = dynamic(() => import('@/components/3d/ServeCanvas'), { ssr: false })

/** One alert, worded as the app words it. */
const Alert = ({ icon, title, text }: { icon: ReactNode; title: string; text: string }) => (
  <div data-after className="mt-6 flex max-w-sm items-center gap-4 border border-line bg-panel/95 p-4">
    <span className="grid size-10 shrink-0 place-items-center bg-brand text-coal">{icon}</span>
    <span><span className="block font-display text-lg leading-tight">{title}</span><span className="text-sm text-mute">{text}</span></span>
  </div>
)
const Facts = ({ items }: { items: string[] }) => <ul data-after className="mt-6 grid max-w-md gap-2.5">{items.map((t) => <li key={t} className="flex gap-3 text-white/90"><Check aria-hidden size={18} className="mt-1 shrink-0 text-signal" />{t}</li>)}</ul>
const head = 'max-w-[18ch] text-[length:var(--text-title)] leading-[1.08] font-bold tracking-[-0.03em] text-balance', small = 'mt-4 max-w-[42ch] text-mute md:text-lg'
const count = (s: Status) => vehicles.filter((v) => v.status === s).length

/** Section 05. One night, one road: a family car at home, then the depot of a business. */
export function WhoWeServe() {
  const root = useRef<HTMLElement>(null), tier = useTier(), progress = useRef<Progress>({ share: 0, phase: 0 })
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false)
  const { ref: stage, near, visible } = useNear<HTMLDivElement>('3000px')
  const load = useSettled(near) // start while the visitor is reading, not mid-scroll; the still picture stands in until then
  const film = (tier === 'low' || tier === 'high') && !failed
  useBeats(root, film, serve, 'top top')
  useGSAP(() => {
    if (!film) return
    const links = gsap.utils.toArray<HTMLElement>('[data-link]', root.current)
    // a link only takes clicks while its own words are showing
    const update = (s: ScrollTrigger) => { progress.current.share = s.progress; const p = serve.phaseAt(s.progress); links.forEach((el) => { const [a = 0, b = 0] = el.closest<HTMLElement>('[data-beat]')!.dataset.beat!.split(',').map(Number); el.style.pointerEvents = p > a + 0.2 && (p < b - 0.1 || b === serve.phases) ? 'auto' : 'none' }) }
    ScrollTrigger.create({ trigger: root.current, start: 'top top', end: 'bottom bottom', onUpdate: update, onRefresh: update })
    return () => links.forEach((el) => { el.style.pointerEvents = '' })
  }, { dependencies: [film], scope: root, revertOnUpdate: true })
  /** Tabbing to a link brings its part of the story on screen. */
  const reveal = (e: FocusEvent<HTMLElement>) => {
    const beat = e.target.closest<HTMLElement>('[data-beat]')
    if (!film || !beat || !e.target.matches(':focus-visible')) return
    const [a = 0, b = 0] = beat.dataset.beat!.split(',').map(Number)
    scrollTo({ top: root.current!.getBoundingClientRect().top + scrollY + serve.timeOf(a + (b - a) * 0.65) * innerHeight })
  }

  return (
    <section ref={root} id="who-we-serve" aria-label="Who we serve" onFocus={reveal} className="tone-gold relative bg-coal" style={film ? { height: `${(serve.length + 1) * 100}svh` } : undefined}>
      <div ref={stage} className={film ? 'sticky top-0 h-svh overflow-hidden' : ''}>
        {film && <>
          <div aria-hidden className="absolute inset-0"><Image src="/images/serve-home.webp" alt="" fill sizes="100vw" className={`object-cover transition-opacity duration-700 ${ready ? 'opacity-0' : ''}`} /></div>
          {load && <SceneBoundary onFail={() => setFailed(true)}><div data-serve className={`absolute inset-0 transition-opacity duration-700 ${ready ? '' : 'opacity-0'}`}><ServeCanvas tier={tier as 'low' | 'high'} active={visible} progress={progress} onReady={() => setReady(true)} onLost={() => setFailed(true)} /></div></SceneBoundary>}
          <div aria-hidden data-veil className="pointer-events-none absolute inset-0 bg-linear-to-b from-coal via-coal/80 via-45% to-transparent to-62% md:bg-linear-to-r md:from-coal/95 md:via-coal/75 md:via-32% md:to-62%" />
          <div aria-hidden data-veil className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-linear-to-b from-coal to-transparent" />
        </>}
        <div className={film ? 'pointer-events-none absolute inset-0' : 'py-20'}>
          <Pane film={film}>
            <Beat film={film} range={[0, 0.98]}><h2 className={head}><Words>{copy.title}</Words></h2><p data-after className={small}>{copy.text}</p></Beat>
          </Pane>
          {!film && <Still src="/images/serve-home.webp" alt={copy.homeAlt} />}
          <Pane film={film}>
            <Beat film={film} range={[1, 1.98]}><h3 className={head}><Words>{copy.parked}</Words></h3><p data-after className={small}>{copy.parkedText}</p><Alert icon={<Bell aria-hidden size={20} />} title="Vibration" text="Family car, 22:14" /></Beat>
            <Beat film={film} range={[2, 3]}><h3 className={head}><Words>{copy.leaves}</Words></h3><Facts items={copy.ownerFacts} /><div data-after data-link className="mt-7 w-fit"><ButtonLink href="/vehicle-tracking" arrow>Vehicle tracking</ButtonLink></div></Beat>
            <Beat film={film} range={[3.05, 3.95]}><p className={head}><Words>{copy.road}</Words></p></Beat>
          </Pane>
          {!film && <Still src="/images/serve-depot.webp" alt={copy.depotAlt} />}
          <Pane film={film}>
            <Beat film={film} range={[4, 4.98]}>
              <h3 className={head}><Words>{copy.status}</Words></h3><p data-after className={small}>{copy.statusText}</p>
              <dl data-after className="mt-6 flex max-w-sm border border-line bg-panel/95">{(['moving', 'stopped', 'offline'] as const).map((s) => <div key={s} className="flex flex-1 flex-col-reverse border-line p-4 not-first:border-l"><dt className="flex items-center gap-2 text-sm text-mute"><span aria-hidden className="size-2 rounded-full" style={{ background: statusMeta[s].ink }} />{statusMeta[s].label}</dt><dd className="font-display text-3xl leading-tight">{count(s)}</dd></div>)}</dl>
            </Beat>
            <Beat film={film} hold range={[5, 6]}><h3 className={head}><Words>{copy.arrives}</Words></h3><Alert icon={<MapPin aria-hidden size={20} />} title="Entered City depot" text="City van, 10:56" /><Facts items={copy.fleetFacts} /><div data-after data-link className="mt-7 w-fit"><ButtonLink href="/fleet-management" arrow>Fleet management</ButtonLink></div></Beat>
          </Pane>
          <div className={film ? 'absolute right-0 bottom-4 left-0' : 'mt-6'} data-veil><div className="shell md:flex md:justify-end"><div className="w-fit bg-coal/85"><DemoBadge>{copy.sample}</DemoBadge></div></div></div>
        </div>
      </div>
    </section>
  )
}
