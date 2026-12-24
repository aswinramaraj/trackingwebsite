'use client'
import Image from 'next/image'
import { useRef } from 'react'
import { solution, solutionCopy as copy } from '@/components/3d/story'
import { Logo } from '@/components/layout/Logo'
import { DemoBadge } from '@/components/ui'
import { Beat, Pane, Still, useBeats, Words } from './film'

/** [from, to] in story phases. */
const BEATS = { connect: [0.12, 0.92], meet: [1.05, 1.9], network: [2.12, 2.86], platform: [3.25, 3.97], close: [5.12, 5.98], sample: [3.2, 6.1] } as const

/**
 * Section 03, The Connected Journey: the marked truck, then every vehicle, then the real FleetIndia dashboard.
 * It overlaps the end of section 02 by one screen, so the camera never leaves the truck.
 */
export function SolutionSection({ film }: { film: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  useBeats(root, film, solution, 'top top', [1.95, 5])
  const type = 'title-type max-w-[17ch] text-balance', line = `${type} font-display font-bold tracking-[-0.03em]`, body = 'mt-4 max-w-[42ch] text-base text-white/85'
  return (
    <section id="solution" aria-label="The solution: FleetIndia" className={film ? 'pointer-events-none relative -mt-[100svh]' : 'relative bg-coal'}>
      <div ref={root} style={film ? { height: `${(solution.length + 1) * 100}svh` } : undefined}>
        <div className={film ? 'sticky top-0 h-svh overflow-hidden' : ''}>
          {film && <div aria-hidden data-shade className="absolute inset-0 bg-linear-to-b from-coal/90 via-coal/60 via-25% to-transparent to-45% opacity-0 md:bg-linear-to-r md:from-coal/95 md:via-coal/75 md:to-55%" />}
          <Pane film={film}>
            <Beat film={film} range={BEATS.connect}><p className={line}><Words>{copy.connect}</Words></p></Beat>
            <Beat film={film} range={BEATS.meet}>
              <h2 className="title-type"><span data-logo className="block">Meet <Logo className="mt-3 w-fit text-[1.15em] leading-none" /></span></h2>
              <p className="mt-7 max-w-[24ch] font-display text-xl leading-snug md:text-2xl"><Words>{copy.meet}</Words></p>
            </Beat>
          </Pane>
          {!film && <Still src="/images/network.webp" alt="Roads seen from above, each vehicle with a green marker and a link into the sky" />}
          <Pane film={film}>
            <Beat film={film} range={BEATS.network}><h3 className={type}><Words>{copy.network}</Words></h3><p data-after className={body}>{copy.networkText}</p></Beat>
            <Beat film={film} range={BEATS.platform}><h3 className={type}><Words>{copy.platform}</Words></h3><p data-after className={body}>{copy.platformText}</p></Beat>
          </Pane>
          {film ? <p className="sr-only">{copy.dashboardAlt}</p>
            : <div className="shell"><Image src="/images/app-dashboard.webp" alt={copy.dashboardAlt} width={2000} height={1500} sizes="(min-width: 1024px) 900px, 100vw" className="h-auto w-full max-w-[900px] border border-line" /><div className="mt-4"><DemoBadge>{copy.sample}</DemoBadge></div></div>}
          <Pane film={film}>
            <div role="list" aria-label="What FleetIndia gives you">
              {copy.benefits.map((b, i) => (
                <div role="listitem" key={b}><Beat film={film} range={[4 + i * 0.245 + 0.02, 4 + (i + 1) * 0.245]}><p className={`${line}`}><Words>{b}</Words></p></Beat></div>
              ))}
            </div>
          </Pane>
          {film && <div aria-hidden data-beat={BEATS.close.join()} className="absolute inset-x-0 bottom-0 h-[34svh] bg-linear-to-t from-coal via-coal/85 to-transparent opacity-0" />}
          <Pane film={film}>
            <Beat film={film} at="bottom" range={BEATS.close}>
              <p className="font-display text-2xl leading-tight font-bold tracking-[-0.03em] text-balance md:text-4xl"><Words>{copy.close}</Words></p>
              <p data-after className="mt-4 text-base text-signal-soft md:text-lg">{copy.sign}</p>
            </Beat>
          </Pane>
          {film && <div data-beat={BEATS.sample.join()} className="absolute inset-x-0 bottom-0 flex justify-center px-4 pb-[1.6svh] opacity-0 md:justify-end md:pr-8"><span className="bg-coal"><DemoBadge>{copy.sample}</DemoBadge></span></div>}
        </div>
      </div>
    </section>
  )
}
