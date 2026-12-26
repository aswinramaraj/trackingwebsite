import Image from 'next/image'

/** The pin is a render of the 3D logo (assets-src/blender/build_logo.py), the name comes from scripts/build-logo.py. Sized by font size, like text. */
export function Logo({ className = 'text-[1.7rem]', live = false }: { className?: string; /** the 3D film draws the pin itself, in the space kept here */ live?: boolean }) {
  return (
    <span role="img" aria-label="En Vaahan" className={`flex items-center gap-[0.2em] ${className}`}>
      <Image data-pin={live || undefined} src="/brand/pin-3d.webp" alt="" width={248} height={320} unoptimized loading="eager" className={`h-[1.5em] w-auto ${live ? 'invisible' : ''}`} />
      <Image src="/brand/envaahan-name.svg" alt="" width={326} height={100} unoptimized loading="eager" className="h-[1.4em] w-auto" />
    </span>
  )
}
