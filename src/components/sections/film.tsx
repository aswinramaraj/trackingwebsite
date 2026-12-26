'use client'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Image from 'next/image'
import type { ReactNode, RefObject } from 'react'
import type { Timeline } from '@/components/3d/story'

gsap.registerPlugin(useGSAP, ScrollTrigger)

/** Words are separate only so they can arrive one after another; spaces keep the sentence whole for screen readers. */
export const Words = ({ children }: { children: string }) => <>{children.split(' ').map((w, i) => <span key={i}>{i > 0 && ' '}<span data-word className="inline-block">{w}</span></span>)}</>

const PLACE = { left: 'items-start pt-28 md:items-center md:pt-0', center: 'items-center justify-center text-center', bottom: 'items-end justify-center pb-[11svh] text-center md:pb-[7svh]' }

/** One moment of text, shown between two story phases. Without 3D it is a plain block in the page. */
export function Beat({ range, film, at = 'left', hold, children }: { range: readonly [number, number]; film: boolean; /** stays on screen when the section ends */ hold?: boolean; at?: keyof typeof PLACE; children: ReactNode }) {
  return (
    <div data-beat={range.join()} data-hold={hold} className={film ? `absolute inset-0 flex opacity-0 ${PLACE[at]}` : 'py-[7svh]'}>
      <div className={film && at === 'left' ? 'md:w-[44%]' : ''}>{children}</div>
    </div>
  )
}

/** Full-height layer with the page margins, for beats. */
export const Pane = ({ film, children }: { film: boolean; children: ReactNode }) => <div className={film ? 'shell absolute inset-0' : 'shell'}><div className={film ? 'relative h-full' : ''}>{children}</div></div>

export const Still = ({ src, alt, position }: { src: string; alt: string; position?: string }) => <div className="relative h-[60svh] overflow-hidden"><Image src={src} alt={alt} fill sizes="100vw" className={`object-cover ${position ?? ''}`} /></div>

/** Plays every beat inside `root` along the scroll, using the same phases as the camera. */
export function useBeats(root: RefObject<HTMLElement | null>, film: boolean, story: Timeline, start: string, shade?: readonly [number, number]) {
  useGSAP(() => {
    if (!film) return
    const { timeOf, length } = story
    const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: root.current, start, end: 'bottom bottom', scrub: 0.35 } })
    tl.set({}, {}, length) // timeline length = scroll length, so phases line up with the camera
    if (shade) tl.fromTo('[data-shade]', { opacity: 0 }, { opacity: 1, duration: 0.3 }, timeOf(shade[0])).to('[data-shade]', { opacity: 0, duration: 0.3 }, timeOf(shade[1]))
    gsap.utils.toArray<HTMLElement>('[data-beat]', root.current).forEach((el) => {
      const [a = 0, b = 0] = el.dataset.beat!.split(',').map(Number), from = timeOf(a), to = timeOf(b), len = to - from
      const words = el.querySelectorAll('[data-word]'), logo = el.querySelector('[data-logo]'), after = el.querySelectorAll('[data-after]')
      tl.set(el, { opacity: 1 }, from)
      if (logo) tl.fromTo(logo, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: len * 0.22, ease: 'power2.out' }, from)
      if (words.length) tl.fromTo(words, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: len * 0.12, stagger: { amount: len * 0.18 }, ease: 'power2.out' }, from + (logo ? len * 0.2 : 0))
      if (after.length) tl.fromTo(after, { opacity: 0 }, { opacity: 1, duration: len * 0.16 }, from + len * 0.32)
      if (!el.dataset.hold) tl.to(el, { opacity: 0, duration: len * 0.12 }, to - len * 0.12)
    })
  }, { dependencies: [film], scope: root, revertOnUpdate: true })
}
