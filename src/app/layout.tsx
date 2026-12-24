import type { Metadata, Viewport } from 'next'
import { IBM_Plex_Mono, Inter, Space_Grotesk } from 'next/font/google'
import type { ReactNode } from 'react'
import { Footer } from '@/components/layout/Footer'
import { Header } from '@/components/layout/Header'
import { Reveal } from '@/components/ui/Reveal'
import { site } from '@/lib/site'
import './globals.css'

const display = Space_Grotesk({ subsets: ['latin'], variable: '--font-space-grotesk' })
const sans = Inter({ subsets: ['latin'], variable: '--font-inter' })
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: '400', variable: '--font-plex-mono', preload: false })

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: 'FleetTrack: GPS vehicle tracking and fleet management', template: '%s | FleetTrack' },
  description: site.description,
  openGraph: { type: 'website', siteName: site.name, title: site.message, description: site.description, images: [{ url: '/images/og.jpg', width: 1200, height: 630, alt: 'A FleetTrack truck on a highway at night' }] },
  twitter: { card: 'summary_large_image' },
}
export const viewport: Viewport = { themeColor: '#07111f', colorScheme: 'dark' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>
        <a href="#main" className="sr-only z-[60] bg-cyan px-4 py-3 text-midnight focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
        <Header /><main id="main" tabIndex={-1} className="outline-none">{children}</main><Footer /><Reveal />
      </body>
    </html>
  )
}
