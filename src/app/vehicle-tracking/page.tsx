import type { Metadata } from 'next'
import { MapDemo } from '@/components/map/MapDemo'
import { FinalCta } from '@/components/sections/FinalCta'
import { startUrl } from '@/lib/site'
import { ButtonLink, PageHero, SpecList } from '@/components/ui'

export const metadata: Metadata = { title: 'Vehicle tracking', description: 'Track your own car, bike or van: live location, journey history, security alerts and family sharing.', alternates: { canonical: '/vehicle-tracking' } }

export default function Page() {
  return (
    <>
      <PageHero title="Know where you left it. Know if it moves." intro="A tracker in the vehicle and an app on your phone. See your car, bike, scooter or van at any time, and hear about it when something changes.">
        <ButtonLink href={startUrl} arrow>Get started</ButtonLink><ButtonLink href="/devices" kind="ghost">See the tracker</ButtonLink>
      </PageHero>
      <section className="shell pb-24"><MapDemo single /></section>
      <section className="on-light"><div className="shell py-24 md:py-32">
        <h2 className="title-type mb-14 max-w-[14ch]">What you can do with it</h2>
        <SpecList items={[
          { name: 'Find it', text: 'Live position on the map with speed, direction and ignition state. You can also ask the tracker for its position right now.' },
          { name: 'Look back', text: 'Trips are detected automatically. See the route, distance, duration, idle time and top speed, and replay the drive. Position history is kept for 180 days.' },
          { name: 'Hear about trouble', text: 'Alerts for vibration, power cut, SOS, low tracker battery and the tracker going offline.' },
          { name: 'Set limits', text: 'Choose a speed limit and get an alert when the vehicle stays above it for 30 seconds.' },
          { name: 'Mark places', text: 'Put a geofence around home, school or work and know when the vehicle arrives or leaves.' },
          { name: 'Share it', text: 'Give family members view access, or send a live link that stops working after the time you choose, from 5 minutes to 7 days.' },
          { name: 'Sell the vehicle', text: 'Release the tracker from your account. Its history is wiped before anyone else can use it.' },
        ]} />
      </div></section>
      <FinalCta />
    </>
  )
}
