'use client'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { usePathname } from 'next/navigation'

gsap.registerPlugin(useGSAP, ScrollTrigger)

/**
 * One batch for the page: anything marked data-reveal rises in as it enters.
 * Content is visible in the HTML and is only hidden here if it is still below the fold.
 */
export function Reveal() {
  const path = usePathname()
  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const items = gsap.utils.toArray<HTMLElement>('[data-reveal]').filter((el) => el.getBoundingClientRect().top > innerHeight * 0.92)
      if (!items.length) return
      gsap.set(items, { autoAlpha: 0, y: 28 })
      ScrollTrigger.batch(items, { start: 'top 90%', once: true, onEnter: (b) => gsap.to(b, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.07, ease: 'power3.out', overwrite: true }) })
      // keyboard users can reach content before scrolling to it
      const show = (e: FocusEvent) => { const el = (e.target as HTMLElement).closest<HTMLElement>('[data-reveal]'); if (el) gsap.set(el, { autoAlpha: 1, y: 0 }) }
      document.addEventListener('focusin', show)
      return () => document.removeEventListener('focusin', show)
    })
    return () => mm.revert()
  }, { dependencies: [path], revertOnUpdate: true })
  return null
}
