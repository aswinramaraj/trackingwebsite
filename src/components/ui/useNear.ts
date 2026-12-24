'use client'
import { useEffect, useRef, useState } from 'react'

/** `near` latches when the element approaches the viewport (load); `visible` tracks it (run/pause). */
export function useNear<T extends HTMLElement>(margin = '600px') {
  const ref = useRef<T>(null)
  const [near, setNear] = useState(false), [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const a = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setNear(true); a.disconnect() } }, { rootMargin: margin })
    const b = new IntersectionObserver(([e]) => setVisible(!!e?.isIntersecting))
    a.observe(el); b.observe(el)
    return () => { a.disconnect(); b.disconnect() }
  }, [margin])
  return { ref, near, visible }
}

/** Turns true once `when` holds and scrolling has paused, so heavy start-up work never lands mid-scroll. */
export function useSettled(when: boolean, quiet = 180) {
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    if (!when || settled) return
    let timer = setTimeout(() => setSettled(true), quiet)
    const wait = () => { clearTimeout(timer); timer = setTimeout(() => setSettled(true), quiet) }
    addEventListener('scroll', wait, { passive: true })
    return () => { clearTimeout(timer); removeEventListener('scroll', wait) }
  }, [when, settled, quiet])
  return settled
}
