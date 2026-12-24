import type { Metadata } from 'next'
import { FinalCta } from '@/components/sections/FinalCta'
import { PageHero, SpecList } from '@/components/ui'

export const metadata: Metadata = { title: 'How it works', description: 'From installing the tracker to seeing your vehicle live: the steps, and what happens to each position.', alternates: { canonical: '/how-it-works' } }

const steps = [
  { name: 'Fit the tracker', text: 'It is wired to the vehicle’s power. Connect the ignition wire too if you want accurate driving and idle times.' },
  { name: 'Create your account', text: 'Sign up with your email address, on the web or in the app.' },
  { name: 'Add the tracker', text: 'Enter the IMEI number and the activation code supplied with it. Name the vehicle and pick its type.' },
  { name: 'Watch it appear', text: 'As soon as the tracker has a GPS fix, the vehicle is on your map. Set a speed limit, draw geofences and invite others when you are ready.' },
]

export default function Page() {
  return (
    <>
      <PageHero title="From the box to the map." intro="Four steps for you. The platform does the rest every time the tracker reports." />
      <section className="shell pb-24 md:pb-32">
        <ol className="relative ml-2 border-l-2 border-signal md:ml-0">
          {steps.map((s, n) => (
            <li key={s.name} data-reveal className="relative grid gap-3 py-10 pl-8 md:grid-cols-12 md:gap-8 md:py-14 md:pl-14">
              <span aria-hidden className="absolute top-13 -left-[0.5625rem] size-4 rounded-full border-2 border-signal bg-coal md:top-[4.4rem]" />
              <h2 className="text-[length:var(--text-sub)] leading-tight md:col-span-5">{n + 1}. {s.name}</h2><p className="max-w-[54ch] text-lg text-mute md:col-span-7">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="on-light"><div className="shell py-24 md:py-32">
        <h2 className="title-type mb-14 max-w-[15ch]">What happens to each position</h2>
        <SpecList items={[
          { name: 'Received', text: 'The tracker connects to our gateway. Only registered trackers are accepted.' },
          { name: 'Checked', text: 'Points without a GPS fix, impossible jumps and duplicates are thrown away, so routes stay clean.' },
          { name: 'Understood', text: 'The platform works out trips, idle time, geofence crossings and alerts.' },
          { name: 'Shown', text: 'The live map updates and alerts go to the people allowed to see that vehicle.' },
          { name: 'Forgotten', text: 'Positions are deleted after 180 days.' },
        ]} />
      </div></section>
      <FinalCta />
    </>
  )
}
