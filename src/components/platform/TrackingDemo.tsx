'use client'
import { Car, LayoutList, MapPinned, Pause, Play, Route } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useEffect, useMemo, useState } from 'react'
import { StatusMark } from '@/components/dashboard/StatusMark'
import { SceneBoundary } from '@/components/three/SceneBoundary'
import { DemoBadge } from '@/components/ui'
import { useNear, useSettled } from '@/components/ui/useNear'
import { routes, statusMeta, trips, vehicles, type Status } from '@/lib/demo/fleet'
import type { View } from './JourneyMap'
import { clock, minutes, VehicleInfoPanel } from './VehicleInfoPanel'

const Loading = () => <div className="grid size-full place-items-center bg-panel text-mute">Loading map</div>
const JourneyMap = dynamic(() => import('./JourneyMap'), { ssr: false, loading: Loading })
const SPEEDS = [1, 2, 3, 5, 10] // the app's replay speeds
const STEPS: { view: View; icon: typeof Car; name: string; text: string }[] = [
  { view: 'fleet', icon: MapPinned, name: 'See every vehicle', text: 'Every vehicle on one map, so nobody has to phone around. Filter by status, then choose one.' },
  { view: 'vehicle', icon: Car, name: 'Open one vehicle', text: 'Its speed, where it last reported from, and how its tracker is doing.' },
  { view: 'journey', icon: Route, name: 'Replay its journey', text: 'Where a trip started, the road it took, where it ended and how long it was driving.' },
]

/**
 * A working preview modelled on the app's live map, tracker card and trip replay (tracker-app/web/src).
 * It reads only src/lib/demo, so no request here can reach customer data.
 */
export function TrackingDemo() {
  const [view, setView] = useState<View>('fleet'), [id, setId] = useState('v1'), [filter, setFilter] = useState<Status | 'all'>('all')
  const [plates, setPlates] = useState(true), [frame, setFrame] = useState(0)
  const [positions, setPositions] = useState<Record<string, number>>(() => Object.fromEntries(vehicles.map((v) => [v.id, v.at])))
  const [progress, setProgress] = useState(0), [playing, setPlaying] = useState(false), [rate, setRate] = useState(1)
  const { ref, near: close, visible } = useNear<HTMLDivElement>(), near = useSettled(close)
  const selected = vehicles.find((v) => v.id === id)!, trip = trips.find((t) => t.vehicle === id)!, length = minutes(trip.end) - minutes(trip.start)
  const shown = useMemo(() => vehicles.filter((v) => filter === 'all' || v.status === filter), [filter])

  // on a phone-sized map six plates cover each other, so they start switched off
  useEffect(() => { if (matchMedia('(max-width: 640px)').matches) setPlates(false) }, [])
  // moving demo vehicles creep along their road at their stated speed
  useEffect(() => {
    if (!visible || view === 'journey') return
    const timer = setInterval(() => setPositions((p) => Object.fromEntries(vehicles.map((v) => [v.id, Math.min(1, p[v.id]! + v.speed / 3600 / routes[v.route].distanceKm)]))), 1000)
    return () => clearInterval(timer)
  }, [visible, view])
  useEffect(() => {
    if (!playing || !visible) return
    let last = performance.now(), raf = 0
    const step = (now: number) => {
      const dt = (now - last) / 1000
      if (dt > 0.033) { last = now; setProgress((p) => Math.min(1, p + (Math.min(dt, 0.2) * rate) / 18)) }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [playing, visible, rate])
  useEffect(() => { if (progress >= 1) setPlaying(false) }, [progress])

  const go = (next: View) => {
    setView(next); setFrame((n) => n + 1)
    if (next === 'fleet') setFilter('all')
    if (next === 'journey') { setProgress(0); setPlaying(!matchMedia('(prefers-reduced-motion: reduce)').matches) } else setPlaying(false)
  }
  const open = (next: string) => { setId(next); go('vehicle') }
  const step = (by: 1 | -1) => { const list = shown.length ? shown : vehicles, at = list.findIndex((v) => v.id === id); open(list[(at + by + list.length) % list.length]!.id) }

  return (
    <div ref={ref} className="border border-line bg-panel text-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <DemoBadge>Interactive product preview. Demonstration data</DemoBadge>
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm"><input type="checkbox" checked={plates} onChange={(e) => setPlates(e.target.checked)} className="size-4 accent-signal" />Plates on map</label>
      </div>
      <div role="group" aria-label="What to try" className="grid grid-cols-3 border-b border-line">
        {STEPS.map((s) => (
          <button key={s.view} type="button" aria-pressed={view === s.view} onClick={() => go(s.view)} className="group border-r border-b-2 border-r-line border-b-transparent px-3 py-3.5 text-left transition-colors last:border-r-0 hover:bg-raised aria-pressed:border-b-signal aria-pressed:bg-raised md:px-5 md:py-4">
            <span className="flex flex-col gap-2 font-display leading-tight md:flex-row md:items-center md:text-lg"><s.icon aria-hidden size={20} className="shrink-0 text-mute group-aria-pressed:text-signal" />{s.name}</span>
            <span className="mt-1.5 hidden text-sm text-mute lg:block">{s.text}</span>
          </button>
        ))}
      </div>
      <p className="border-b border-line px-4 py-3 text-sm text-mute lg:hidden">{STEPS.find((s) => s.view === view)!.text}</p>

      <div className="lg:grid lg:h-[38rem] lg:grid-cols-[17rem_1fr_20rem]">
        <div className="flex min-h-0 flex-col border-b border-line lg:border-r lg:border-b-0">
          <div role="group" aria-label="Filter by status" className="flex gap-2 overflow-x-auto p-3 lg:flex-wrap">
            {(['all', 'moving', 'stopped', 'offline'] as const).map((f) => (
              <button key={f} type="button" aria-pressed={filter === f} onClick={() => { go('fleet'); setFilter(f) }} className="min-h-9 shrink-0 rounded-full border border-line px-3 text-sm hover:bg-raised aria-pressed:border-white aria-pressed:bg-white aria-pressed:text-coal">
                {f === 'all' ? `All ${vehicles.length}` : `${vehicles.filter((v) => v.status === f).length} ${statusMeta[f].label}`}
              </button>
            ))}
          </div>
          <ul aria-label="Demo vehicles" className="flex overflow-x-auto border-t border-line lg:block lg:overflow-y-auto">
            {shown.map((v) => (
              <li key={v.id} className="shrink-0 border-r border-line lg:border-r-0 lg:border-b">
                <button type="button" aria-pressed={v.id === id && view !== 'fleet'} onClick={() => open(v.id)} className="flex w-full items-center justify-between gap-5 border-l-2 border-transparent px-4 py-3 text-left transition-colors hover:bg-raised aria-pressed:border-signal aria-pressed:bg-raised">
                  <span><span className="block font-mono text-sm">{v.plate}</span><span className="text-sm text-mute">{v.name}</span></span>
                  <span className="text-right"><StatusMark status={v.status} /><span className="block text-sm text-mute tabular-nums">{v.status === 'offline' ? v.lastSeen : `${v.speed} km/h`}</span></span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex min-h-0 min-w-0 flex-col border-b border-line lg:border-r lg:border-b-0">
          <div className="h-[24rem] lg:h-auto lg:min-h-0 lg:grow" role="region" aria-label="Demonstration map">
            {near ? <SceneBoundary fallback={<p className="grid size-full place-items-center p-8 text-center text-mute">The map needs WebGL, which is not available in this browser. Every vehicle and its details are still listed.</p>}>
              <JourneyMap all={vehicles} shown={shown} selected={selected} view={view} frame={frame} positions={positions} plates={plates} trip={trip} progress={progress} onSelect={open} />
            </SceneBoundary> : <Loading />}
          </div>
          {view === 'journey' && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line p-3">
              <button type="button" onClick={() => { if (progress >= 1) setProgress(0); setPlaying(!playing) }} className="flex min-h-11 items-center gap-2 rounded-[3px] bg-brand px-4 font-display font-medium text-coal hover:bg-brand-dark">{playing ? <Pause aria-hidden size={18} /> : <Play aria-hidden size={18} />}{playing ? 'Pause' : 'Play'}</button>
              <input type="range" min={0} max={1000} value={Math.round(progress * 1000)} aria-label={`Position in the trip of ${selected.plate}`} aria-valuetext={`${clock(minutes(trip.start) + length * progress)}, ${(progress * trip.km).toFixed(1)} of ${trip.km} kilometres`} onChange={(e) => { setPlaying(false); setProgress(Number(e.target.value) / 1000) }} className="h-11 min-w-0 grow basis-32 accent-signal" />
              <label className="flex items-center gap-2 text-sm text-mute">Speed<select value={rate} onChange={(e) => setRate(Number(e.target.value))} className="min-h-11 border border-line bg-panel px-2 text-white">{SPEEDS.map((s) => <option key={s} value={s}>{s}x</option>)}</select></label>
            </div>
          )}
        </div>

        <div className="min-h-0 lg:overflow-y-auto">
          {view === 'fleet' ? (
            <div className="flex h-full flex-col gap-4 p-4">
              <h4 className="flex items-center gap-2 font-display text-lg"><LayoutList aria-hidden size={18} className="text-signal" />The fleet right now</h4>
              <dl className="border-t border-line">
                {(['moving', 'stopped', 'offline'] as const).map((s) => <div key={s} className="flex items-center justify-between border-b border-line py-3"><dt><StatusMark status={s} /></dt><dd className="font-display text-2xl leading-none tabular-nums">{vehicles.filter((v) => v.status === s).length}</dd></div>)}
                <div className="flex items-center justify-between border-b border-line py-3"><dt className="text-sm">Distance today</dt><dd className="font-display text-2xl leading-none tabular-nums">{Math.round(vehicles.reduce((a, v) => a + v.todayKm, 0))} <span className="font-sans text-sm text-mute">km</span></dd></div>
              </dl>
              <p className="mt-auto text-sm text-mute">Select a marker on the map, or a vehicle in the list, to open it.</p>
            </div>
          ) : <VehicleInfoPanel vehicle={selected} trip={trip} replay={view === 'journey'} progress={progress} onStep={step} onReplay={() => go('journey')} onClose={() => go('vehicle')} />}
        </div>
      </div>
    </div>
  )
}
