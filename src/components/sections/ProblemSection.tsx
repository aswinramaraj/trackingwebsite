'use client'
import { useRef, type Ref } from 'react'
import { copy, gap } from '@/components/3d/story'
import { Logo } from '@/components/layout/Logo'
import { Beat, Pane, Still, useBeats, Words } from './film'

/** [from, to] in story phases. */
const BEATS = { journey: [1.15, 1.93], lost: [2.12, 2.94], intro: [3.06, 3.94], marked: [4.24, 4.92] } as const

/**
 * Section 02. One truck is running, the lights go out, En Vaahan is introduced in the dark, then the truck is marked.
 * The 3D film plays behind this section; the text is ordinary HTML in reading order.
 * Without 3D the same sentences become a normal page with still images.
 */
export function ProblemSection({ film, ref }: { film: boolean; ref?: Ref<HTMLElement> }) {
  const root = useRef<HTMLDivElement>(null)
  useBeats(root, film, gap, 'top 60%', [0.8, 4.9])
  const type = 'title-type max-w-[17ch] text-balance', line = `${type} font-display font-bold tracking-[-0.03em]`
  return (
    <section ref={ref} id="visibility-gap" aria-label="The visibility gap" className={`relative ${film ? '' : 'bg-coal'}`}>
      <div ref={root} style={film ? { height: `${(gap.length - 0.6 + 1) * 100}svh` } : undefined}>
        <div className={film ? 'sticky top-0 h-svh overflow-hidden' : ''}>
          {film ? <div aria-hidden data-shade className="absolute inset-0 bg-linear-to-b from-coal/70 via-coal/10 to-transparent opacity-0 md:hidden" />
            : <Still src="/images/gap-journey.webp" alt="An En Vaahan truck driving along a highway at night" />}
          <Pane film={film}>
            <Beat film={film} range={BEATS.journey}><h2 className={type}><Words>{copy.journey}</Words></h2></Beat>
            <Beat film={film} range={BEATS.lost}><p className={`${line} tone-gold text-signal`}><Words>{copy.lost}</Words></p></Beat>
            <Beat film={film} at="center" range={BEATS.intro}>
              <h2 data-logo className={film ? 'flex justify-center' : ''}><Logo live={film} className="text-[clamp(2.4rem,6vw,5.5rem)] leading-none" /></h2>
              <p className="mt-5 text-lg text-white/85 md:mt-7 md:text-2xl"><Words>{copy.intro}</Words></p>
            </Beat>
          </Pane>
          {!film && <Still src="/images/gap-signal.webp" alt="The same truck, marked and lit by a yellow GPS signal" />}
          <Pane film={film}><Beat film={film} range={BEATS.marked}><p className={line}><Words>{copy.marked}</Words></p></Beat></Pane>
        </div>
      </div>
    </section>
  )
}
