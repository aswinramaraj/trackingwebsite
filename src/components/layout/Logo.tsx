/** A route that turns twice and arrives: the mark is also an abstract F. */
export function Logo({ className = 'text-xl' }: { className?: string }) {
  return (
    <span className={`flex items-center gap-[0.4em] font-display font-medium tracking-tight ${className}`}>
      <svg viewBox="0 0 28 28" className="size-[1.4em] shrink-0" fill="none" aria-hidden>
        <path d="M6 26V8a4 4 0 0 1 4-4h9M6 15h9" stroke="currentColor" strokeWidth="3" />
        <circle cx="22.5" cy="4" r="3.5" fill="#00d5ff" /><circle cx="18.5" cy="15" r="2" fill="#00d5ff" />
      </svg>
      FleetTrack
    </span>
  )
}
