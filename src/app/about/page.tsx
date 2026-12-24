import type { Metadata } from 'next'
import Image from 'next/image'
import { FinalCta } from '@/components/sections/FinalCta'
import { PageHero, SpecList } from '@/components/ui'

export const metadata: Metadata = { title: 'About', description: 'FleetIndia builds the tracker gateway, platform and apps as one system for vehicle owners and fleet operators.', alternates: { canonical: '/about' } }

export default function Page() {
  return (
    <>
      <PageHero title="Built around one question: where is it?" intro="FleetIndia makes GPS tracking for people who own one vehicle and businesses that run many. The answer should be quick, accurate and only visible to the right people." />
      <div className="relative h-[60svh] overflow-hidden"><Image src="/images/network.webp" alt="Illustration of connected vehicles on roads at night, seen from above" fill sizes="100vw" className="object-cover" /></div>
      <section className="shell grid gap-12 py-24 md:grid-cols-12 md:py-36">
        <h2 className="title-type md:col-span-5">How we work</h2>
        <div className="md:col-span-7"><SpecList items={[
          { name: 'One system', text: 'We build the gateway trackers talk to, the platform that stores the data, and the web and phone apps you use. They are designed together.' },
          { name: 'Your data is yours', text: 'Vehicle positions are visible to the owner and the people they invite. History is deleted after 180 days, or as soon as you release the tracker.' },
          { name: 'Say what is true', text: 'We list only what the product does today. Figures and vehicles on this website are demonstrations and are marked that way.' },
        ]} /></div>
      </section>
      <FinalCta />
    </>
  )
}
