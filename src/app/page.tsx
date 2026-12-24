import type { Metadata } from 'next'
import { Bell, Clock, Map as MapIcon, Radio, Route, Users, Wrench, FileText, Hexagon, Truck } from 'lucide-react'
import { FinalCta } from '@/components/sections/FinalCta'
import { Hardware } from '@/components/sections/Hardware'
import { Journey } from '@/components/sections/Journey'
import { ButtonLink, SpecList } from '@/components/ui'

export const metadata: Metadata = { alternates: { canonical: '/' } }
const i = { size: 20, 'aria-hidden': true, className: 'shrink-0' } as const

export default function Home() {
  return (
    <>
      <Journey />
      <section className="on-light">
        <div className="shell grid gap-12 py-24 md:grid-cols-12 md:py-36">
          <div className="md:col-span-5"><h2 className="title-type">Your own vehicle, always findable.</h2><p className="mt-6 max-w-[42ch] text-lg text-mute">For one car, bike or van. Your phone tells you when something happens, so you do not have to keep checking.</p><div className="mt-8"><ButtonLink href="/vehicle-tracking" kind="dark" arrow>Vehicle tracking</ButtonLink></div></div>
          <div className="md:col-span-7"><SpecList items={[
            { name: 'Vehicle location', icon: <MapIcon {...i} />, text: 'Current position, speed and whether the ignition is on.' },
            { name: 'Journey history', icon: <Route {...i} />, text: 'Every trip with its route, distance, duration and top speed. Replay any of them.' },
            { name: 'Security alerts', icon: <Bell {...i} />, text: 'Vibration, power cut, SOS and geofence alerts sent to your phone.' },
            { name: 'Family sharing', icon: <Users {...i} />, text: 'Let someone else view the vehicle, or send a link that expires.' },
            { name: 'Device information', icon: <Radio {...i} />, text: 'Tracker battery, mobile signal, satellites and when it was last seen.' },
          ]} /></div>
        </div>
      </section>
      <section>
        <div className="shell py-24 md:py-36">
          <div className="grid gap-8 md:grid-cols-12 md:items-end"><h2 className="title-type md:col-span-8">Run the fleet from facts, not phone calls.</h2><div className="md:col-span-4 md:justify-self-end"><ButtonLink href="/fleet-management" kind="ghost" arrow>Fleet management</ButtonLink></div></div>
          <div className="mt-14"><SpecList items={[
            { name: 'Every vehicle together', icon: <Truck {...i} />, text: 'All vehicles on one map and one list, grouped by moving, stopped, no GPS and offline.' },
            { name: 'Route monitoring', icon: <Route {...i} />, text: 'Follow the live position, then compare routes and trips afterwards.' },
            { name: 'Geofencing', icon: <Hexagon {...i} />, text: 'Draw a circle or polygon around a site and get an alert on entry, exit or both.' },
            { name: 'Reports', icon: <FileText {...i} />, text: 'Daily distance, trips, top speed, driving time and idle time for each vehicle.' },
            { name: 'Drivers', icon: <Clock {...i} />, text: 'Main and backup driver per vehicle, with phone number and licence expiry.' },
            { name: 'Service records', icon: <Wrench {...i} />, text: 'Service history, cost and next due date for every vehicle.' },
          ]} /></div>
        </div>
      </section>
      <Hardware />
      <FinalCta />
    </>
  )
}
