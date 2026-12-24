'use client'
import { useState } from 'react'

/** Single-series bars: distance per day. Hover, focus or tap shows the exact value. */
export function DistanceChart({ data }: { data: { day: string; km: number }[] }) {
  const [on, setOn] = useState<number | null>(null)
  const top = Math.ceil(Math.max(...data.map((d) => d.km)) / 200) * 200, ticks = [top, top / 2, 0]
  return (
    <figure>
      <figcaption className="mb-6 flex items-baseline justify-between gap-4"><span className="font-display text-lg">Distance, last 7 days</span><span className="label-type text-mute">km, all vehicles</span></figcaption>
      <div className="grid grid-cols-[2.5rem_1fr] gap-x-2">
        <div aria-hidden className="label-type flex h-52 flex-col justify-between text-right text-mute">{ticks.map((t) => <span key={t} className="-my-2">{t}</span>)}</div>
        <div className="relative h-52">
          <div aria-hidden className="absolute inset-0 flex flex-col justify-between">{ticks.map((t) => <span key={t} className="h-px bg-line" />)}</div>
          <ul className="relative flex h-full gap-0.5">
            {data.map((d, i) => (
              <li key={d.day} className="flex-1">
                <button type="button" aria-label={`${d.day}: ${d.km} kilometres`} onMouseEnter={() => setOn(i)} onMouseLeave={() => setOn(null)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} className="relative flex h-full w-full items-end justify-center">
                  <span className="w-6 rounded-t-[4px] bg-cyan transition-opacity" style={{ height: `${(d.km / top) * 100}%`, opacity: on === null || on === i ? 1 : 0.45 }} />
                  {on === i && <span className="label-type absolute z-10 whitespace-nowrap border border-line bg-midnight px-2 py-1 text-white" style={{ bottom: `calc(${(d.km / top) * 100}% + 8px)` }}>{d.km} km</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <span /><ul aria-hidden className="label-type mt-2 flex gap-0.5 text-center text-mute">{data.map((d) => <li key={d.day} className="flex-1">{d.day}</li>)}</ul>
      </div>
    </figure>
  )
}
