'use client'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Layer, Map as MapView, Marker, NavigationControl, Source, type MapRef } from '@vis.gl/react-maplibre'
import { setWorkerUrl } from 'maplibre-gl'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTone } from '@/components/ui/useTone'
import { nightStyle } from '@/components/map/style'
import { along, routes, statusMeta, type DemoTrip, type DemoVehicle, type LngLat } from '@/lib/demo/fleet'

setWorkerUrl('/maplibre/worker.mjs')

export type View = 'fleet' | 'vehicle' | 'journey'
const line = (coordinates: LngLat[]) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates } })
const box = (p: LngLat[]): [LngLat, LngLat] => { const x = p.map((c) => c[0]), y = p.map((c) => c[1]); return [[Math.min(...x), Math.min(...y)], [Math.max(...x), Math.max(...y)]] }
const round = { 'line-cap': 'round' as const, 'line-join': 'round' as const }

type Props = { all: DemoVehicle[]; shown: DemoVehicle[]; selected: DemoVehicle; view: View; /** goes up when the camera should reframe */ frame: number; positions: Record<string, number>; plates: boolean; trip: DemoTrip; progress: number; onSelect: (id: string) => void }

/** The map: every vehicle, one vehicle up close, or one recorded trip being replayed. */
export default function JourneyMap({ all, shown, selected, view, frame, positions, plates, trip, progress, onSelect }: Props) {
  const ref = useRef<MapRef>(null), [failed, setFailed] = useState(false), [toneRef, tone] = useTone()
  const route = routes[selected.route].coordinates, where = (v: DemoVehicle) => along(routes[v.route].coordinates, positions[v.id] ?? v.at)
  const now = useMemo(() => along(route, progress), [route, progress])
  const [whole, done] = useMemo(() => [line(route), line([...route.slice(0, now.index), now.point])], [route, now])
  const start = useMemo(() => box(all.map((v) => along(routes[v.route].coordinates, v.at).point)), [all])

  const latest = useRef(where(selected).point)
  useEffect(() => { latest.current = where(selected).point })
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    const map = ref.current, duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1100
    if (!map) return
    if (view === 'fleet') map.fitBounds(start, { padding: 70, duration })
    else if (view === 'journey') map.fitBounds(box(route), { padding: 64, duration })
    else map.flyTo({ center: latest.current, zoom: 14.2, duration })
  }, [view, selected.id, frame, route, start])

  return (
    <div ref={toneRef} className="relative size-full">
      <MapView
        ref={ref} mapStyle={nightStyle} initialViewState={{ bounds: start, fitBoundsOptions: { padding: 70 } }} minZoom={7} maxZoom={17}
        cooperativeGestures dragRotate={false} pitchWithRotate={false} attributionControl={{ compact: true, customAttribution: 'Demo routes: OSRM' }}
        onError={() => setFailed(true)} onSourceData={(e) => { if (e.sourceId === 'osm' && e.tile) setFailed(false) }} style={{ width: '100%', height: '100%' }}
      >
        <NavigationControl position="top-right" showCompass={false} />
        <Source id="whole" type="geojson" data={whole}><Layer id="whole" type="line" layout={{ ...round, visibility: view === 'journey' ? 'visible' : 'none' }} paint={{ 'line-color': '#8a8a8a', 'line-width': 3 }} /></Source>
        <Source id="done" type="geojson" data={done}>
          <Layer id="done-casing" type="line" layout={{ ...round, visibility: view === 'journey' ? 'visible' : 'none' }} paint={{ 'line-color': '#0f0f10', 'line-width': 9 }} />
          <Layer id="done" type="line" layout={{ ...round, visibility: view === 'journey' ? 'visible' : 'none' }} paint={{ 'line-color': tone.line, 'line-width': 4.5 }} />
        </Source>
        {view === 'journey' ? (
          <>
            {([['Start', trip.from, route[0]!], ['End', trip.to, route.at(-1)!]] as const).map(([name, place, at]) => (
              <Marker key={name} longitude={at[0]} latitude={at[1]} style={{ pointerEvents: 'none' }}>
                <span className="relative block size-3.5 rounded-full border-[3px] border-white bg-coal"><span className="label-type absolute top-full left-1/2 mt-1.5 -translate-x-1/2 bg-coal/90 px-2 py-0.5 whitespace-nowrap text-white">{name}<span className="sr-only">: {place}</span></span></span>
              </Marker>
            ))}
            <Marker longitude={now.point[0]} latitude={now.point[1]} style={{ zIndex: 3, pointerEvents: 'none' }}>
              <span role="img" aria-label={`${selected.plate} during the replay`} className="grid size-10 place-items-center rounded-full border-2 border-go bg-coal"><svg viewBox="0 0 24 24" className="size-5" style={{ transform: `rotate(${now.heading}deg)` }} aria-hidden><path d="M12 2 20 21l-8-4.5L4 21z" fill="#5aaeff" /></svg></span>
            </Marker>
          </>
        ) : shown.map((v) => {
          const a = where(v), on = v.id === selected.id && view === 'vehicle', m = statusMeta[v.status]
          return (
            <Marker key={v.id} longitude={a.point[0]} latitude={a.point[1]} style={{ zIndex: on ? 3 : 1 }}>
              <button type="button" onClick={() => onSelect(v.id)} aria-pressed={on} aria-label={`${v.plate}, ${v.name}, ${m.label}. Show details`} className="group relative grid size-11 place-items-center">
                <span className={`grid place-items-center rounded-full border-2 bg-coal transition-[width,height] ${on ? 'size-11' : 'size-8 group-hover:size-10'}`} style={{ borderColor: m.ink }}>
                  <svg viewBox="0 0 24 24" className={on ? 'size-5' : 'size-4'} style={v.status === 'moving' ? { transform: `rotate(${a.heading}deg)` } : undefined} aria-hidden>
                    {v.status === 'moving' ? <path d="M12 2 20 21l-8-4.5L4 21z" fill={m.ink} /> : v.status === 'stopped' ? <rect x="6" y="6" width="12" height="12" fill={m.ink} /> : <path d="M5 5l14 14M19 5 5 19" stroke={m.ink} strokeWidth="3" />}
                  </svg>
                </span>
                <span className={`label-type pointer-events-none absolute top-full left-1/2 -translate-x-1/2 bg-coal/90 px-2 py-0.5 whitespace-nowrap ${on || plates ? '' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'}`}>{v.plate}</span>
              </button>
            </Marker>
          )
        })}
      </MapView>
      {failed && <p role="status" className="label-type absolute inset-x-4 top-4 w-fit bg-coal/90 px-3 py-2 text-amber">Street map unavailable. Demo vehicles are still shown.</p>}
    </div>
  )
}
