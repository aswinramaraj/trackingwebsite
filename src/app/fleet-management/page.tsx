import type { Metadata } from 'next'
import { DashboardDemo } from '@/components/dashboard/DashboardDemo'
import { FinalCta } from '@/components/sections/FinalCta'
import { ButtonLink, PageHero, SpecList } from '@/components/ui'

export const metadata: Metadata = { title: 'Fleet management', description: 'See every vehicle, trip, driver and alert in one place. Fleet tracking for transport, delivery and logistics businesses.', alternates: { canonical: '/fleet-management' } }

export default function Page() {
  return (
    <>
      <PageHero title="Every vehicle answers at once." intro="One list, one map and one set of alerts for the whole fleet. Built for operators who need to know what is happening without calling each driver.">
        <ButtonLink href="/contact" arrow>Request a demo</ButtonLink><ButtonLink href="/pricing" kind="ghost">How pricing works</ButtonLink>
      </PageHero>
      <section className="shell pb-24"><DashboardDemo /></section>
      <section className="border-t border-line"><div className="shell grid gap-12 py-24 md:grid-cols-12 md:py-32">
        <h2 className="title-type md:col-span-4">During the day</h2>
        <div className="md:col-span-8"><SpecList items={[
          { name: 'Live status', text: 'Moving, stopped, no GPS or offline for every vehicle, updated as trackers report.' },
          { name: 'Needs attention', text: 'Overspeeding, long stops, lost GPS and offline vehicles are raised as alerts.' },
          { name: 'Site arrivals', text: 'Geofences around depots and customer sites record entries and exits.' },
        ]} /></div>
        <h2 className="title-type mt-10 md:col-span-4">At the end of it</h2>
        <div className="md:col-span-8 md:mt-10"><SpecList items={[
          { name: 'Daily reports', text: 'Distance, trips, top speed, driving time and idle time per vehicle and day.' },
          { name: 'Trip comparison', text: 'Replay a route, or put several vehicles side by side.' },
          { name: 'Drivers and service', text: 'Who drives what, licence expiry dates, service history, costs and next due dates.' },
        ]} /></div>
      </div></section>
      <FinalCta />
    </>
  )
}
