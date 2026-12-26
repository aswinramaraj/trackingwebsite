'use client'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Image from 'next/image'
import { useRef } from 'react'
import { command, platformCopy as copy } from '@/components/3d/story'
import { TrackingDemo } from '@/components/platform/TrackingDemo'
import { ButtonLink, DemoBadge } from '@/components/ui'
import { Beat, Pane, Still, useBeats, Words } from './film'

gsap.registerPlugin(useGSAP, ScrollTrigger)

/** Section 04, opening: the room forms around the dashboard, then the camera enters the screen. Part of the film. */
export function PlatformIntro({ film }: { film: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  useBeats(root, film, command, 'top top', [1.45, 2.5])
  return (
    <section id="platform" aria-label="Inside En Vaahan" className={`tone-gold relative ${film ? 'pointer-events-none -mt-[100svh]' : 'bg-coal'}`}>
      <div ref={root} style={film ? { height: `${(command.length + 1) * 100}svh` } : undefined}>
        <div className={film ? 'sticky top-0 h-svh overflow-hidden' : ''}>
          {film ? <><div aria-hidden data-shade className="absolute inset-0 bg-coal/80 opacity-0" /><div aria-hidden data-beat="0.42,1.3" className="absolute inset-x-0 bottom-0 h-[38svh] bg-linear-to-t from-coal via-coal/85 to-transparent opacity-0" /><p className="sr-only">{copy.roomAlt}</p></>
            : <Still src="/images/command-centre.webp" alt={copy.roomAlt} />}
          <Pane film={film}>
            <Beat film={film} at="bottom" range={[0.42, 1.3]}>
              <h2 className="mx-auto max-w-[24ch] font-display text-2xl leading-tight font-bold tracking-[-0.03em] text-balance md:text-4xl"><Words>{copy.welcome}</Words></h2>
              <p data-after className="mx-auto mt-4 max-w-[52ch] text-lg text-white/85">{copy.welcomeText}</p>
            </Beat>
          </Pane>
          <div {...(film && { 'data-beat': '0.42,1.5' })} className={film ? 'absolute inset-x-0 bottom-0 flex justify-center px-4 pb-[1.6svh] opacity-0 md:justify-end md:pr-8' : 'shell'}><span className="bg-coal"><DemoBadge>{copy.sample}</DemoBadge></span></div>
        </div>
      </div>
    </section>
  )
}

const VALUES = ['Easier vehicle monitoring', 'Better journey visibility', 'Tracking in one central place', 'More informed operational decisions']
const PATHS = [
  { title: 'Individual vehicle tracking', text: 'One car, bike or van. See it on your phone and share it with family.', href: '/vehicle-tracking', link: 'Vehicle tracking', src: '/images/app-map-phone.webp', alt: 'The En Vaahan map on a phone, following one demo vehicle', size: [780, 1560], pos: 'object-[50%_18%]' },
  { title: 'Business fleet management', text: 'Every vehicle, driver and trip, with alerts and daily reports.', href: '/fleet-management', link: 'Fleet management', src: '/images/app-dashboard.webp', alt: 'The En Vaahan dashboard with six demo vehicles', size: [2000, 1500], pos: 'object-top' },
] as const

/** The camera draws back and the one interface divides into the two ways of using it, which section 05 picks up. */
function TwoDirections({ film }: { film: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add('(min-width: 1024px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)', () => {
      const [one, two] = gsap.utils.toArray<HTMLElement>('[data-path]', root.current), shift = () => (two!.offsetLeft - one!.offsetLeft) / 2
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: 0.35, invalidateOnRefresh: true } })
        .fromTo('[data-room]', { scale: 1.5 }, { scale: 1, duration: 1 }, 0)
        .fromTo('[data-end]', { opacity: 1, y: 0 }, { opacity: 0, y: -30, duration: 0.18 }, 0.22)
        .fromTo(one!, { x: shift, scale: 1.08, opacity: 0 }, { x: 0, scale: 1, opacity: 1, duration: 0.42, ease: 'power2.inOut' }, 0.24)
        .fromTo(two!, { x: () => -shift(), scale: 1.08 }, { x: 0, scale: 1, duration: 0.42, ease: 'power2.inOut' }, 0.24)
        .fromTo('[data-next]', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.18 }, 0.44)
        .fromTo('[data-words]', { opacity: 0 }, { opacity: 1, duration: 0.16 }, 0.58)
        .set({}, {}, 1)
    })
    return () => mm.revert()
  }, { dependencies: [film], scope: root, revertOnUpdate: true }) // the film changes the page height above, so measure again
  return (
    <div ref={root} className="relative lg:motion-safe:h-[230svh]">
      <div className="relative overflow-hidden py-24 lg:motion-safe:sticky lg:motion-safe:top-0 lg:motion-safe:flex lg:motion-safe:h-svh lg:motion-safe:flex-col lg:motion-safe:justify-center lg:motion-safe:pt-24 lg:motion-safe:pb-8">
        <div aria-hidden data-room className="absolute inset-0"><Image src="/images/command-centre.webp" alt="" fill sizes="100vw" className="object-cover opacity-45" /></div>
        <div aria-hidden className="absolute inset-0 bg-linear-to-b from-coal via-coal/55 to-coal" />
        <div className="shell relative">
          <div className="grid lg:motion-safe:text-center lg:motion-safe:*:[grid-area:1/1]">
            <p data-end className="mx-auto max-w-[26ch] lg:max-w-none font-display text-2xl leading-tight font-bold tracking-[-0.03em] text-balance md:text-4xl">{copy.end}</p>
            <h3 data-next className="mx-auto mt-16 mb-10 text-2xl leading-tight md:text-4xl lg:motion-safe:my-0">{copy.next}</h3>
          </div>
          <div className="mt-8 grid gap-6 lg:grid-cols-2 lg:gap-10">
            {PATHS.map((p) => (
              <article key={p.href} data-path>
                <div className="relative h-56 overflow-hidden border border-line bg-panel md:h-72 lg:h-[min(40svh,26rem)]"><Image src={p.src} alt={p.alt} width={p.size[0]} height={p.size[1]} sizes="(min-width: 1024px) 45vw, 100vw" className={`size-full object-cover ${p.pos}`} /></div>
                <div data-words className="border border-t-0 border-line bg-panel flex flex-wrap items-end justify-between gap-4 p-5"><div><h4 className="font-display text-2xl">{p.title}</h4><p className="mt-1 max-w-[42ch] text-mute">{p.text}</p></div><ButtonLink href={p.href} kind="ghost" arrow>{p.link}</ButtonLink></div>
              </article>
            ))}
          </div>
          <div className="mt-4 lg:text-right"><DemoBadge>{copy.sample}</DemoBadge></div>
        </div>
      </div>
    </div>
  )
}

/** Section 04, main part. Ordinary page content that rises over the last frame of the film. */
export function PlatformSection({ film }: { film: boolean }) {
  return (
    <section aria-label="Try En Vaahan" className={`tone-gold relative ${film ? '-mt-[62svh]' : ''}`}>
      {film && <div aria-hidden className="h-[22svh] bg-linear-to-b from-transparent to-coal" />}
      <div className="bg-coal">
        <div className="shell pt-10 pb-20 md:pb-28">
          <div className="mb-10 grid gap-5 md:grid-cols-12 md:items-end">
            <h3 className="font-display text-[clamp(1.65rem,3vw,2.75rem)] leading-[1.05] tracking-tight md:col-span-8">{copy.title.map((t, i) => <span key={t} className="block">{i > 0 && ' '}{t}</span>)}</h3>
            <p className="max-w-[44ch] text-lg text-mute md:col-span-4">{copy.text}</p>
          </div>
          <TrackingDemo />
          <ul className="mt-12 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-4">{VALUES.map((v) => <li key={v} className="border-t border-line py-4 font-display text-lg">{v}</li>)}</ul>
        </div>
        <TwoDirections film={film} />
      </div>
    </section>
  )
}
