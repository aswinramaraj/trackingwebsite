'use client'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { loginUrl, nav, primaryNav } from '@/lib/site'
import { Logo } from './Logo'

export function Header() {
  const path = usePathname()
  const [open, setOpen] = useState(false), [solid, setSolid] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const on = () => setSolid(scrollY > 40)
    on(); addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])
  useEffect(() => { setOpen(false) }, [path])
  useEffect(() => {
    if (!open) return
    document.documentElement.style.overflow = 'hidden'
    panel.current?.querySelector('a')?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); toggle.current?.focus() }
      if (e.key !== 'Tab') return
      const f = [toggle.current!, ...panel.current!.querySelectorAll<HTMLElement>('a')], i = f.indexOf(document.activeElement as HTMLElement)
      if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); (e.shiftKey ? f.at(-1)! : f[0]!).focus() }
    }
    addEventListener('keydown', key)
    return () => { document.documentElement.style.overflow = ''; removeEventListener('keydown', key) }
  }, [open])

  return (
    <header className={`fixed inset-x-0 top-0 z-50 text-white transition-colors duration-300 ${solid || open ? 'border-b border-line bg-coal/92 backdrop-blur-md' : 'border-b border-transparent'}`}>
      <div className="shell flex h-18 items-center justify-between gap-6">
        <Link href="/" aria-label="FleetIndia home" className="relative z-10"><Logo /></Link>
        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
          {primaryNav.map((n) => (
            <Link key={n.href} href={n.href} aria-current={path === n.href ? 'page' : undefined}
              className="relative py-2 text-[0.9375rem] text-white/80 transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-left after:scale-x-0 after:bg-brand after:transition-transform after:duration-300 hover:text-coal hover:after:scale-x-100 aria-[current=page]:text-white aria-[current=page]:after:scale-x-100">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="relative z-10 flex items-center gap-2 sm:gap-4">
          {loginUrl && <a href={loginUrl} className="hidden py-2 text-[0.9375rem] text-white/80 hover:text-white sm:block">Log in</a>}
          <Link href="/contact" className="hidden min-h-11 items-center rounded-[3px] border border-white/35 px-4 font-display text-[0.9375rem] transition-colors hover:border-signal hover:text-signal sm:flex">Request a demo</Link>
          <button ref={toggle} type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="site-menu" aria-label={open ? 'Close menu' : 'Open menu'} className="grid size-11 place-items-center">
            {open ? <X aria-hidden /> : <Menu aria-hidden />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div id="site-menu" ref={panel} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="absolute inset-x-0 top-18 h-[calc(100dvh-4.5rem)] overflow-y-auto bg-coal">
            <nav aria-label="All pages" className="shell grid py-6 md:grid-cols-2 md:gap-x-16">
              {nav.map((n, i) => (
                <motion.div key={n.href} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.03 * i, duration: 0.3 }} className="border-b border-line">
                  <Link href={n.href} onClick={() => setOpen(false)} className="group flex flex-col gap-1 py-4 md:py-6">
                    <span className="font-display text-2xl transition-colors group-hover:text-signal md:text-4xl">{n.label}</span>
                    <span className="text-mute">{n.note}</span>
                  </Link>
                </motion.div>
              ))}
              <div className="flex flex-wrap gap-6 py-6 text-lg">
                <Link href="/contact" onClick={() => setOpen(false)} className="text-signal">Request a demo</Link>
                {loginUrl && <a href={loginUrl}>Log in</a>}
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
