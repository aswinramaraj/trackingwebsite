import type { Metadata } from 'next'
import Image from 'next/image'
import { FinalCta } from '@/components/sections/FinalCta'
import { PageHero } from '@/components/ui'

export const metadata: Metadata = { title: 'Industries', description: 'How transport, delivery, field service, passenger transport and farm operators can use FleetTrack.', alternates: { canonical: '/industries' } }

const industries = [
  { name: 'Transport and haulage', need: 'Long routes, few check-ins, and customers asking for an arrival time.', use: 'Live position on the highway, long-stop alerts, and a temporary live link you can send to the customer.' },
  { name: 'Delivery and distribution', need: 'Many short trips from the same depot.', use: 'Geofences record when vans leave and return. Daily reports show trips, distance and idle time.' },
  { name: 'Field service', need: 'Technicians spread across a city.', use: 'See who is closest, and keep a trip record for each visit.' },
  { name: 'Staff and passenger transport', need: 'Buses and cabs that must drive safely and arrive on time.', use: 'Overspeed alerts, an SOS alarm, and driver details with licence expiry dates.' },
  { name: 'Farms and equipment', need: 'Tractors that work far from the office.', use: 'Tractors are a vehicle type of their own. Vibration and power-cut alerts tell you if someone interferes.' },
]

export default function Page() {
  return (
    <>
      <PageHero title="Different loads. Same questions." intro="Where is it, when did it arrive, and how was it driven? Here is how the same platform answers for different kinds of work." />
      <div className="relative h-[52svh] overflow-hidden"><Image src="/images/side.webp" alt="FleetTrack truck passing under highway lights at night" fill sizes="100vw" className="object-cover" /></div>
      <section className="shell py-16 md:py-24">
        {industries.map((x) => (
          <article key={x.name} data-reveal className="grid gap-4 border-b border-line py-12 md:grid-cols-12 md:gap-8 md:py-16">
            <h2 className="text-[length:var(--text-sub)] leading-tight md:col-span-5">{x.name}</h2>
            <div className="md:col-span-7"><p className="max-w-[58ch] text-lg">{x.need}</p><p className="mt-3 max-w-[58ch] text-mute">{x.use}</p></div>
          </article>
        ))}
      </section>
      <FinalCta />
    </>
  )
}
