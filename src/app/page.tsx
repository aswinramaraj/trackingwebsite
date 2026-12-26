import type { Metadata } from 'next'
import { FinalCta } from '@/components/sections/FinalCta'
import { Hardware } from '@/components/sections/Hardware'
import { Journey } from '@/components/sections/Journey'
import { WhoWeServe } from '@/components/sections/WhoWeServe'

export const metadata: Metadata = { alternates: { canonical: '/' } }

export default function Home() {
  return (
    <>
      <Journey />
      <WhoWeServe />
      <Hardware />
      <FinalCta />
    </>
  )
}
