import type { Metadata } from 'next'
import { connection } from 'next/server'
import { ContactForm } from '@/components/sections/ContactForm'
import { databaseConfigured } from '@/lib/server/mongo'
import { loginUrl, site } from '@/lib/site'

export const metadata: Metadata = { title: 'Contact and demo', description: 'Request a FleetIndia demo, ask for a price or send a question.', alternates: { canonical: '/contact' } }

export default async function Page() {
  await connection() // read the setting when the page is opened, not when the site is built
  return (
    <>
      <div className="shell grid gap-14 pt-40 pb-28 md:grid-cols-12 md:pt-52">
        <div className="md:col-span-5">
          <h1 className="title-type">Tell us what you need to track.</h1>
          <p className="mt-8 max-w-[42ch] text-lg text-mute">Ask for a demo, a price or an answer. It helps to know how many vehicles you have and what kind.</p>
          <ul className="mt-10 grid gap-3 text-lg">
            {site.email && <li><a className="underline decoration-signal underline-offset-4" href={`mailto:${site.email}`}>{site.email}</a></li>}
            {site.phone && <li><a className="underline decoration-signal underline-offset-4" href={`tel:${site.phone.replace(/\s/g, '')}`}>{site.phone}</a></li>}
            {loginUrl && <li className="text-mute">Already a customer? <a className="text-white underline decoration-signal underline-offset-4" href={loginUrl}>Log in</a></li>}
          </ul>
        </div>
        <div className="md:col-span-6 md:col-start-7"><ContactForm connected={databaseConfigured()} /></div>
      </div>
    </>
  )
}
