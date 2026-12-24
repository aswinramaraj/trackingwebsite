import type { Metadata, Viewport } from 'next'
import { DM_Mono, DM_Sans } from 'next/font/google'
import type { ReactNode } from 'react'
import { Footer } from '@/components/layout/Footer'
import { Header } from '@/components/layout/Header'
import { Reveal } from '@/components/ui/Reveal'
import { site } from '@/lib/site'
import './globals.css'

// the same families as the app
const sans = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans' })
const mono = DM_Mono({ subsets: ['latin'], weight: '400', variable: '--font-dm-mono', preload: false })

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: 'FleetIndia: GPS vehicle tracking and fleet management', template: '%s | FleetIndia' },
  description: site.description,
  openGraph: { type: 'website', siteName: site.name, title: site.message, description: site.description, images: [{ url: '/images/og.jpg', width: 1200, height: 630, alt: 'A FleetIndia truck on a highway at night' }] },
  twitter: { card: 'summary_large_image' },
}
export const viewport: Viewport = { themeColor: '#0f0f10', colorScheme: 'dark' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <a href="#main" className="sr-only z-[60] bg-brand px-4 py-3 text-coal focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
        <Header /><main id="main" tabIndex={-1} className="outline-none">{children}</main><Footer /><Reveal />
      </body>
    </html>
  )
}
