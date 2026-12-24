'use client'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import { useRef, useState } from 'react'
import { ButtonLink } from '@/components/ui'
import { useTier } from '@/components/three/capability'
import { journey } from '@/components/three/journeyState'
import { SceneBoundary } from '@/components/three/SceneBoundary'
import { ProblemSection } from './ProblemSection'
import { PlatformIntro, PlatformSection } from './PlatformSection'
import { SolutionSection } from './SolutionSection'
import { useNear } from '@/components/ui/useNear'

gsap.registerPlugin(useGSAP, ScrollTrigger)
const JourneyCanvas = dynamic(() => import('@/components/three/JourneyCanvas'), { ssr: false })

/**
 * The opening runs as one film: Earth, the dive to India, the visibility gap, then the connected journey and the command centre. The copy is ordinary scrolling HTML over a sticky
 * stage; scroll position only moves the camera, so the page works the same without WebGL.
 */
export function Journey() {
  const root = useRef<HTMLDivElement>(null), gap = useRef<HTMLElement>(null), tier = useTier()
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false)
  const { ref: stage, visible } = useNear<HTMLDivElement>()
  const film = (tier === 'low' || tier === 'high') && !failed

  useGSAP(() => {
    if (!film) return
    journey.y = -1
    ScrollTrigger.create({
      trigger: root.current, start: 'top top', end: 'bottom bottom',
      onUpdate: (s) => { journey.target = s.scroll() - s.start },
      onRefresh: (s) => {
        const vh = innerHeight, problem = gap.current!, solved = root.current!.querySelector<HTMLElement>('#solution')!
        journey.land = problem.offsetTop - vh * 0.6 // matches ProblemSection's text timeline
        journey.fleet = problem.offsetTop + problem.offsetHeight - vh
        journey.room = solved.offsetTop + solved.offsetHeight - vh
        journey.end = s.end - s.start
        journey.target = s.scroll() - s.start
        root.current!.dataset.acts = [journey.land, journey.fleet, journey.room, journey.end].join()
      },
    })
  }, { dependencies: [film], scope: root, revertOnUpdate: true })

  return (
    <>
    <div ref={root} className="relative">
      <div aria-hidden className="absolute inset-0">
        <div ref={stage} className="sticky top-0 h-svh overflow-hidden">
          <Image src="/images/earth.webp" alt="" fill priority sizes="100vw" className={`object-cover object-[78%_50%] transition-opacity duration-700 ${film && ready ? 'opacity-0' : ''}`} />
          {film && <SceneBoundary onFail={() => setFailed(true)}><div className={`absolute inset-0 transition-opacity duration-700 ${ready ? '' : 'opacity-0'}`}><JourneyCanvas tier={tier} active={visible} onReady={() => setReady(true)} onLost={() => setFailed(true)} /></div></SceneBoundary>}
        </div>
      </div>

      <section className="pointer-events-none relative flex min-h-svh flex-col justify-between pt-28 pb-10 md:justify-end md:pb-16">
        <div aria-hidden className="absolute inset-0 bg-linear-to-b from-coal/80 via-transparent to-coal/90 md:bg-linear-to-r md:from-coal/75 md:via-coal/20 md:to-transparent" />
        <div className="shell relative flex grow flex-col justify-between md:block md:grow-0">
          <h1 className="hero-type"><span className="block">Every Vehicle. </span><span className="block">Every Journey. </span><span className="block">Complete Control.</span></h1>
          <div className="md:mt-8">
            <p className="max-w-[40ch] text-base text-white/85 md:text-lg">Real-time vehicle visibility and intelligent fleet management. Everything connected in one platform.</p>
            <div className="pointer-events-auto mt-7 flex flex-wrap gap-3"><ButtonLink href="#solution" arrow>Explore FleetIndia</ButtonLink><ButtonLink href="/contact" kind="ghost">Get a Demo</ButtonLink></div>
          </div>
        </div>
      </section>

      {film && <div aria-hidden className="h-[170svh]" />}

      <ProblemSection ref={gap} film={film} />
      <SolutionSection film={film} />
      <PlatformIntro film={film} />
    </div>
    <PlatformSection film={film} />
    </>
  )
}
