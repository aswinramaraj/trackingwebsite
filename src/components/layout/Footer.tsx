import Link from 'next/link'
import { loginUrl, nav, site } from '@/lib/site'
import { Logo } from './Logo'

export function Footer() {
  return (
    <footer className="border-t border-line bg-midnight">
      <div className="shell grid gap-12 py-16 md:grid-cols-12">
        <div className="md:col-span-5"><Logo /><p className="mt-5 max-w-[34ch] text-mute">{site.message}</p></div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-1 md:col-span-7 md:grid-cols-3">
          {nav.map((n) => <Link key={n.href} href={n.href} className="py-1.5 text-mute transition-colors hover:text-white">{n.label}</Link>)}
          <Link href="/contact" className="py-1.5 text-mute transition-colors hover:text-white">Contact</Link>
          {loginUrl && <a href={loginUrl} className="py-1.5 text-mute transition-colors hover:text-white">Log in</a>}
        </nav>
      </div>
      <p className="shell border-t border-line py-6 text-sm text-mute">© {new Date().getFullYear()} FleetTrack. Vehicles, routes and figures shown on this site are demonstration data. Earth imagery: NASA EOSDIS GIBS.</p>
    </footer>
  )
}
