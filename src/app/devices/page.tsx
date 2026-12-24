import type { Metadata } from 'next'
import { Hardware } from '@/components/sections/Hardware'
import { FinalCta } from '@/components/sections/FinalCta'
import { ButtonLink, PageHero, SpecList } from '@/components/ui'

export const metadata: Metadata = { title: 'GPS tracking devices', description: 'The GT06N vehicle tracker: what it reports, how it connects and what comes with it.', alternates: { canonical: '/devices' } }

export default function Page() {
  return (
    <>
      <PageHero title="The part you fit and forget." intro="FleetIndia runs on the GT06N, a wired vehicle tracker supplied with an Airtel IoT SIM already inside." />
      <Hardware heading={false} />
      <section className="shell py-24 md:py-32">
        <h2 className="title-type mb-14">What it is and what it sends</h2>
        <SpecList items={[
          { name: 'Model', text: 'GT06N' },
          { name: 'Positioning', text: 'GPS. Reports latitude, longitude, speed, heading, time and satellite count.' },
          { name: 'Connection', text: 'GSM mobile network. The data connection runs through the supplied SIM.' },
          { name: 'Vehicle signals', text: 'Ignition state (when the ignition wire is connected) and external power.' },
          { name: 'Tracker signals', text: 'Internal battery level and mobile signal strength.' },
          { name: 'Alarms', text: 'SOS, power cut, vibration, low battery and power off.' },
          { name: 'Works with', text: 'Cars, bikes, scooters, vans, trucks, buses, autos and tractors can all be set up in the app.' },
        ]} />
        <div className="mt-12 flex flex-wrap items-center gap-6"><ButtonLink href="/contact" arrow>Ask for the datasheet</ButtonLink><p className="max-w-[50ch] text-mute">Dimensions, voltage range and certifications are in the manufacturer’s datasheet. We share it before you order.</p></div>
      </section>
      <FinalCta />
    </>
  )
}
