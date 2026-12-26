import Image from 'next/image'
import { ButtonLink } from '@/components/ui'
import { startUrl } from '@/lib/site'

export function FinalCta() {
  return (
    <section className="tone-gold relative isolate flex min-h-[86svh] items-end overflow-hidden text-white">
      <Image src="/images/departure.webp" alt="" fill sizes="100vw" className="-z-10 object-cover" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-coal via-coal/45 to-coal" />
      <div className="shell pb-20 md:pb-28">
        <h2 className="hero-type max-w-[15ch]">TAKE CONTROL OF EVERY JOURNEY.</h2>
        <div className="mt-10 flex flex-wrap gap-3"><ButtonLink href={startUrl} arrow>Get started</ButtonLink><ButtonLink href="/contact" kind="ghost">Talk to our team</ButtonLink></div>
      </div>
    </section>
  )
}
