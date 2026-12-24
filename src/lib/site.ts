const clean = (v: string | undefined) => v?.trim().replace(/\/+$/, '') || null

export const site = {
  name: 'FleetTrack',
  message: 'Every Vehicle. Every Journey. Complete Control.',
  description:
    'GPS vehicle tracking and fleet management. See live location, trips, geofences and alerts for one vehicle or a whole fleet.',
  url: clean(process.env.NEXT_PUBLIC_SITE_URL) ?? 'http://localhost:4310',
  appUrl: clean(process.env.NEXT_PUBLIC_APP_URL),
  apiUrl: clean(process.env.NEXT_PUBLIC_API_URL),
  email: clean(process.env.NEXT_PUBLIC_CONTACT_EMAIL),
  phone: clean(process.env.NEXT_PUBLIC_CONTACT_PHONE),
}

/** Real customer app routes (tracker-app/web). Null until the app URL is configured. */
export const loginUrl = site.appUrl && `${site.appUrl}/login`
export const startUrl = site.appUrl ? `${site.appUrl}/register` : '/contact'

export const nav = [
  { href: '/vehicle-tracking', label: 'Vehicle tracking', note: 'For your own car, bike or van' },
  { href: '/fleet-management', label: 'Fleet management', note: 'For businesses running several vehicles' },
  { href: '/platform', label: 'Platform', note: 'Every feature, described plainly' },
  { href: '/devices', label: 'Devices', note: 'The tracker and what it reports' },
  { href: '/how-it-works', label: 'How it works', note: 'From the box to the live map' },
  { href: '/industries', label: 'Industries', note: 'Where tracking earns its place' },
  { href: '/pricing', label: 'Pricing', note: 'How quotes work' },
  { href: '/about', label: 'About', note: 'What we build and how' },
] as const
export const primaryNav = nav.filter((n) => ['/vehicle-tracking', '/fleet-management', '/platform', '/devices', '/pricing'].includes(n.href))
