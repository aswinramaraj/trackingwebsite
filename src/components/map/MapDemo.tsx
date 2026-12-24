'use client'
import dynamic from 'next/dynamic'
import { Pause, Play } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { DemoBadge } from '@/components/ui'
import { SceneBoundary } from '@/components/three/SceneBoundary'
import { useNear, useSettled } from '@/components/ui/useNear'
import { routes, statusMeta, vehicles as fleet } from '@/lib/demo/fleet'
import { StatusMark } from '@/components/dashboard/StatusMark'

const Loading = () => <div className="grid size-full place-items-center bg-panel text-mute">Loading map</div>
const FleetMap = dynamic(() => import('./FleetMap'), { ssr: false, loading: Loading })

/** Interactive demo: select a vehicle, replay its trip, show or hide the geofence. */
export function MapDemo({ single = false }: { single?: boolean }) {
  const vehicles = useMemo(() => (single ? fleet.slice(4, 5) : fleet), [single])
  const [selected, setSelected] = useState(vehicles[0]!.id)
  const [positions, setPositions] = useState<Record<string, number>>(() => Object.fromEntries(vehicles.map((v) => [v.id, v.at])))
  const [fence, setFence] = useState(true), [history, setHistory] = useState(true), [playing, setPlaying] = useState(false)
  const { ref, near: close, visible } = useNear<HTMLDivElement>(), near = useSettled(close)
  const v = vehicles.find((x) => x.id === selected)!, pos = positions[selected]!, km = routes[v.route].distanceKm

  useEffect(() => {
    if (!playing || !visible) return
    let last = performance.now(), id = 0
    const step = (now: number) => {
      const dt = (now - last) / 1000
      if (dt > 0.033) { last = now; setPositions((p) => ({ ...p, [selected]: Math.min(1, p[selected]! + dt / 16) })) }
      id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [playing, visible, selected])
  useEffect(() => { if (pos >= 1) setPlaying(false) }, [pos])

  const play = () => { if (pos >= 1) setPositions((p) => ({ ...p, [selected]: 0 })); setHistory(true); setPlaying(!playing) }
  const pick = (id: string) => { setSelected(id); setPlaying(false) }

  return (
    <div ref={ref} className="border border-line bg-panel text-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <DemoBadge />
        <div className="flex flex-wrap gap-5">
          {([['Geofence', fence, setFence], ['Trip history', history, setHistory]] as const).map(([name, on, set]) => (
            <label key={name} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="size-4 accent-signal" />{name}</label>
          ))}
        </div>
      </div>
      <div className={single ? '' : 'lg:grid lg:grid-cols-[19rem_1fr]'}>
        {!single && (
          <ul aria-label="Demo vehicles" className="flex overflow-x-auto border-b border-line lg:block lg:border-r lg:border-b-0">
            {vehicles.map((x) => (
              <li key={x.id} className="shrink-0 border-r border-line lg:border-r-0 lg:border-b">
                <button type="button" aria-pressed={x.id === selected} onClick={() => pick(x.id)} className="flex w-full items-center justify-between gap-6 border-l-2 border-transparent px-4 py-3.5 text-left transition-colors hover:bg-raised aria-pressed:border-signal aria-pressed:bg-raised">
                  <span><span className="block font-display">{x.name}</span><span className="label-type text-mute">{x.plate}</span></span>
                  <StatusMark status={x.status} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="h-[26rem] md:h-[34rem]" role="region" aria-label="Demonstration map">
          {near ? <SceneBoundary fallback={<p className="grid size-full place-items-center p-8 text-center text-mute">The map needs WebGL, which is not available in this browser. Vehicle details are listed alongside.</p>}>
            <FleetMap vehicles={vehicles} selected={selected} onSelect={pick} positions={positions} showFence={fence} showHistory={history} />
          </SceneBoundary> : <Loading />}
        </div>
      </div>
      <div className="grid items-center gap-x-8 gap-y-4 border-t border-line p-4 md:grid-cols-[auto_1fr_auto]">
        <button type="button" onClick={play} className="flex min-h-11 items-center gap-2.5 rounded-[3px] bg-brand px-4 font-display font-medium text-coal hover:bg-brand-dark">{playing ? <Pause aria-hidden size={18} /> : <Play aria-hidden size={18} />}{playing ? 'Pause' : 'Replay trip'}</button>
        <input type="range" min={0} max={1000} value={Math.round(pos * 1000)} aria-label={`Position along the trip of ${v.name}`} aria-valuetext={`${(pos * km).toFixed(1)} of ${km} kilometres`} onChange={(e) => { setPlaying(false); setPositions((p) => ({ ...p, [selected]: Number(e.target.value) / 1000 })) }} className="h-11 w-full accent-signal" />
        <p className="label-type text-mute"><span className="text-white">{v.plate}</span>, {statusMeta[v.status].label.toLowerCase()}, {(pos * km).toFixed(1)} of {km} km</p>
      </div>
    </div>
  )
}
