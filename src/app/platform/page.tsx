import type { Metadata } from 'next'
import { MapDemo } from '@/components/map/MapDemo'
import { FinalCta } from '@/components/sections/FinalCta'
import { PageHero, SpecList } from '@/components/ui'

export const metadata: Metadata = { title: 'Platform features', description: 'Live map, trips, alerts, geofences, reports, drivers, service records and sharing, explained plainly.', alternates: { canonical: '/platform' } }

const groups = [
  { name: 'Track', items: [
    { name: 'Live map', text: 'Position, speed, heading and ignition for each vehicle, pushed to the map as the tracker reports.' },
    { name: 'Trips', text: 'Detected automatically from ignition or movement, with route, distance, duration, average speed, top speed and idle time.' },
    { name: 'Replay', text: 'Play back a trip or a whole day with a speed chart, and compare vehicles.' },
    { name: 'Ask the tracker', text: 'Owners can request the current position or status, change the reporting interval, or restart the tracker.' },
  ] },
  { name: 'Alert', items: [
    { name: 'Driving', text: 'Ignition on, ignition off, overspeed and long stop.' },
    { name: 'Security', text: 'SOS, power cut, vibration, and tracker switched off.' },
    { name: 'Geofences', text: 'Entry and exit for circles and polygons, up to 20 per vehicle.' },
    { name: 'Tracker health', text: 'Low battery, GPS lost, offline and back online.' },
    { name: 'Delivery', text: 'Push notifications on the phone. Each person decides whether they receive them.' },
  ] },
  { name: 'Manage', items: [
    { name: 'Daily reports', text: 'Distance, top speed, driving time, idle time and trips per day, in the vehicle’s own time zone.' },
    { name: 'Drivers', text: 'Contact details, licence number and expiry, and main and backup vehicles.' },
    { name: 'Service', text: 'Records with odometer, garage, cost and next due date.' },
    { name: 'Access', text: 'The owner controls each vehicle. Viewers can see it but cannot change it.' },
  ] },
  { name: 'Protect', items: [
    { name: 'Private by default', text: 'Only the owner and the people they invite can see a vehicle.' },
    { name: 'Links that end', text: 'Shared live links expire, can be cancelled at any time, and never show history or alerts.' },
    { name: 'Activation codes', text: 'A tracker can only be added with the code supplied with it. Repeated wrong codes lock it for an hour.' },
    { name: 'Clean handover', text: 'Releasing a tracker wipes its history before the next owner.' },
  ] },
]

export default function Page() {
  return (
    <>
      <PageHero title="Everything it does. Nothing it doesn’t." intro="The complete feature list. If something is not on this page, ask us before you buy." />
      {groups.map((g, n) => (
        <div key={g.name}>
          <section className="border-t border-line"><div className="shell grid gap-10 py-20 md:grid-cols-12 md:py-28">
            <h2 className="title-type md:sticky md:top-28 md:col-span-4 md:self-start">{g.name}</h2>
            <div className="md:col-span-8"><SpecList items={g.items} /></div>
          </div></section>
          {n === 0 && <div className="shell pb-24"><MapDemo /></div>}
        </div>
      ))}
      <FinalCta />
    </>
  )
}
