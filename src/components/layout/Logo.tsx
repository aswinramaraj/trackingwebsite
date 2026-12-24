import Image from 'next/image'

/** Redrawn from assets-src/brand/logo-original.webp. Sized by font size, like text. */
export function Logo({ className = 'text-[1.7rem]' }: { className?: string }) {
  return <span className={`block ${className}`}><Image src="/brand/fleetindia.svg" alt="FleetIndia" width={525} height={100} unoptimized loading="eager" className="h-[1.4em] w-auto max-w-full object-contain object-left" /></span>
}
