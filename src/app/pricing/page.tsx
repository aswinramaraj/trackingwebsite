import type { Metadata } from 'next'
import { FinalCta } from '@/components/sections/FinalCta'
import { ButtonLink, PageHero, SpecList } from '@/components/ui'

export const metadata: Metadata = { title: 'Pricing', description: 'How FleetIndia quotes work for one vehicle or a whole fleet.', alternates: { canonical: '/pricing' } }

const offers = [
  { name: 'One vehicle', text: 'For your own car, bike, scooter or van.', cta: 'Ask for a price', items: ['GT06N tracker with SIM', 'Live map, trips and replay', 'Alerts on your phone', 'Sharing with family'] },
  { name: 'A fleet', text: 'For businesses with several vehicles.', cta: 'Request a fleet quote', items: ['A tracker with SIM for each vehicle', 'Everything for one vehicle, across all of them', 'Drivers, service records and daily reports', 'A demo with our team first'] },
]

export default function Page() {
  return (
    <>
      <PageHero title="A clear quote before you commit." intro="We price by what you need tracked. Tell us about your vehicles and we will send a written quote." />
      <section className="shell pb-24 md:pb-32"><div className="grid border border-line md:grid-cols-2">
        {offers.map((o, n) => (
          <article key={o.name} className={`flex flex-col p-8 md:p-12 ${n ? 'border-t border-line bg-panel md:border-t-0 md:border-l' : ''}`}>
            <h2 className="text-[length:var(--text-sub)]">{o.name}</h2><p className="mt-3 max-w-[40ch] text-mute">{o.text}</p>
            <ul className="mt-8 mb-10 grow">{o.items.map((i) => <li key={i} className="border-t border-line py-3">{i}</li>)}</ul>
            <div><ButtonLink href="/contact" kind={n ? 'primary' : 'ghost'} arrow>{o.cta}</ButtonLink></div>
          </article>
        ))}
      </div></section>
      <section className="on-light"><div className="shell py-24 md:py-32"><h2 className="title-type mb-14">Before you ask</h2><SpecList items={[
        { name: 'Why are there no prices here?', text: 'The cost depends on how many vehicles you have, what they are and how they will be fitted. We would rather give you the real figure than a starting price.' },
        { name: 'Do I need my own SIM?', text: 'No. The tracker is supplied with an Airtel IoT SIM.' },
        { name: 'Are some features only for fleets?', text: 'No. Live map, trips, alerts, geofences, reports, drivers and service records work the same for one vehicle or many.' },
        { name: 'Can I add vehicles later?', text: 'Yes. Each new tracker is added to the same account with its own activation code.' },
      ]} /></div></section>
      <FinalCta />
    </>
  )
}
