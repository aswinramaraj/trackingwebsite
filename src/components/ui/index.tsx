import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'

const styles = {
  primary: 'bg-cyan text-midnight hover:bg-ice',
  ghost: 'border border-current/40 hover:border-current hover:bg-current/5',
  dark: 'bg-midnight text-white hover:bg-graphite',
}
export const buttonClass = (kind: keyof typeof styles = 'primary') =>
  `group inline-flex min-h-12 items-center justify-center gap-3 rounded-[3px] px-6 py-3 font-display text-base font-medium transition-colors duration-200 ${styles[kind]}`

export function ButtonLink({ href, kind = 'primary', children, arrow = false }: { href: string; kind?: keyof typeof styles; children: ReactNode; arrow?: boolean }) {
  const inner = <>{children}{arrow && <ArrowRight aria-hidden size={18} className="transition-transform duration-200 group-hover:translate-x-1" />}</>
  return /^https?:/.test(href) ? <a href={href} className={buttonClass(kind)}>{inner}</a> : <Link href={href} className={buttonClass(kind)}>{inner}</Link>
}

/** Must accompany every simulated figure on the site. */
export function DemoBadge({ children = 'Demonstration data. Not live customer tracking.' }: { children?: ReactNode }) {
  return (
    <p className="label-type inline-flex items-center gap-2 border border-amber/50 px-3 py-1.5 text-amber">
      <span aria-hidden className="size-1.5 bg-amber" />{children}
    </p>
  )
}

export function PageHero({ title, intro, children }: { title: string; intro: string; children?: ReactNode }) {
  return (
    <header className="shell pt-40 pb-16 md:pt-52 md:pb-24">
      <h1 className="hero-type max-w-[13ch]">{title}</h1>
      <div className="mt-10 grid gap-8 md:grid-cols-12">
        <p className="max-w-[58ch] text-lg text-mute md:col-span-6 md:col-start-7 md:text-xl">{intro}</p>
        {children && <div className="flex flex-wrap gap-3 md:col-span-6 md:col-start-7">{children}</div>}
      </div>
    </header>
  )
}

/** Ruled rows: name on the left, plain description on the right. */
export function SpecList({ items }: { items: { name: string; text: string; icon?: ReactNode }[] }) {
  return (
    <dl className="border-t border-line">
      {items.map((i) => (
        <div key={i.name} data-reveal className="grid gap-2 border-b border-line py-6 md:grid-cols-12 md:gap-6">
          <dt className="flex items-center gap-3 font-display text-xl md:col-span-5">{i.icon}{i.name}</dt>
          <dd className="max-w-[60ch] text-mute md:col-span-7">{i.text}</dd>
        </div>
      ))}
    </dl>
  )
}
