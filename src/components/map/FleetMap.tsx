'use client'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Layer, Map as MapView, Marker, NavigationControl, Source, type MapRef } from '@vis.gl/react-maplibre'
import { setWorkerUrl } from 'maplibre-gl'
import { useEffect, useMemo, useRef, useState } from 'react'
import { along, depot, routes, statusMeta, type DemoVehicle, type LngLat } from '@/lib/demo/fleet'
import { useTone } from '@/components/ui/useTone'
import { nightStyle } from './style'

setWorkerUrl('/maplibre/worker.mjs')

const fence = (() => {
  const [lon, lat] = depot.center, dLat = depot.radiusM / 111_320, dLon = dLat / Math.cos((lat * Math.PI) / 180)
  const ring = Array.from({ length: 65 }, (_, i) => { const a = (i / 64) * Math.PI * 2; return [lon + Math.cos(a) * dLon, lat + Math.sin(a) * dLat] })
  return { type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [ring] } }
})()
const lineFeature = (coordinates: LngLat[], id: string) => ({ type: 'Feature' as const, properties: { id }, geometry: { type: 'LineString' as const, coordinates } })
const bounds = (lines: LngLat[][]): [LngLat, LngLat] => {
  const p = lines.flat(), x = p.map((c) => c[0]), y = p.map((c) => c[1])
  return [[Math.min(...x), Math.min(...y)], [Math.max(...x), Math.max(...y)]]
}

export type FleetMapProps = { vehicles: DemoVehicle[]; selected: string; onSelect: (id: string) => void; positions: Record<string, number>; showFence: boolean; showHistory: boolean }

export default function FleetMap({ vehicles, selected, onSelect, positions, showFence, showHistory }: FleetMapProps) {
  const ref = useRef<MapRef>(null)
  const [failed, setFailed] = useState(false), [toneRef, tone] = useTone()
  const current = vehicles.find((v) => v.id === selected) ?? vehicles[0]!
  const line = routes[current.route].coordinates
  const pos = positions[current.id] ?? current.at
  const all = useMemo(() => ({ type: 'FeatureCollection' as const, features: vehicles.map((v) => lineFeature(routes[v.route].coordinates, v.id)) }), [vehicles])
  const done = useMemo(() => { const a = along(line, pos); return lineFeature([...line.slice(0, a.index), a.point], 'done') }, [line, pos])
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const first = useRef(true)

  useEffect(() => {
    if (first.current) { first.current = false; return }
    ref.current?.fitBounds(bounds([line]), { padding: 60, duration: reduced ? 0 : 900 })
  }, [line, reduced])

  return (
    <div ref={toneRef} className="relative size-full">
      <MapView
        ref={ref} mapStyle={nightStyle} initialViewState={{ bounds: bounds(vehicles.map((v) => routes[v.route].coordinates)), fitBoundsOptions: { padding: 44 } }}
        cooperativeGestures dragRotate={false} pitchWithRotate={false} attributionControl={{ compact: true, customAttribution: 'Demo routes: OSRM' }}
        onError={() => setFailed(true)} onSourceData={(e) => { if (e.sourceId === 'osm' && e.tile) setFailed(false) }} style={{ width: '100%', height: '100%' }}
      >
        <NavigationControl position="top-right" showCompass={false} />
        <Source id="fence" type="geojson" data={fence}>
          <Layer id="fence-fill" type="fill" layout={{ visibility: showFence ? 'visible' : 'none' }} paint={{ 'fill-color': tone.soft, 'fill-opacity': 0.08 }} />
          <Layer id="fence-line" type="line" layout={{ visibility: showFence ? 'visible' : 'none' }} paint={{ 'line-color': tone.soft, 'line-width': 1.5, 'line-dasharray': [3, 2] }} />
        </Source>
        <Source id="routes" type="geojson" data={all}><Layer id="routes" type="line" paint={{ 'line-color': '#8a8a8a', 'line-width': 2, 'line-opacity': 0.7 }} layout={{ 'line-join': 'round' }} /></Source>
        <Source id="done" type="geojson" data={done}>
          <Layer id="done-casing" type="line" layout={{ 'line-cap': 'round', 'line-join': 'round', visibility: showHistory ? 'visible' : 'none' }} paint={{ 'line-color': '#0f0f10', 'line-width': 8 }} />
          <Layer id="done-line" type="line" layout={{ 'line-cap': 'round', 'line-join': 'round', visibility: showHistory ? 'visible' : 'none' }} paint={{ 'line-color': tone.line, 'line-width': 4 }} />
        </Source>
        {showFence && <Marker longitude={depot.center[0]} latitude={depot.center[1]} style={{ pointerEvents: 'none' }}><span className="label-type text-signal-soft">{depot.name}</span></Marker>}
        {vehicles.map((v) => {
          const a = along(routes[v.route].coordinates, positions[v.id] ?? v.at), on = v.id === current.id, m = statusMeta[v.status]
          return (
            <Marker key={v.id} longitude={a.point[0]} latitude={a.point[1]} style={{ zIndex: on ? 3 : 1 }}>
              <button type="button" onClick={() => onSelect(v.id)} aria-pressed={on} aria-label={`${v.name}, ${v.plate}, ${m.label}`} className="group relative grid size-11 place-items-center">
                <span className={`grid place-items-center rounded-full border-2 bg-coal transition-[width,height] ${on ? 'size-10' : 'size-7'}`} style={{ borderColor: m.ink }}>
                  <svg viewBox="0 0 24 24" className={on ? 'size-5' : 'size-3.5'} style={{ transform: `rotate(${a.heading}deg)` }} aria-hidden>
                    {v.status === 'moving' ? <path d="M12 2 20 21l-8-4.5L4 21z" fill={m.ink} /> : <rect x="6" y="6" width="12" height="12" fill={m.ink} />}
                  </svg>
                </span>
                <span className={`label-type pointer-events-none absolute top-full left-1/2 -translate-x-1/2 whitespace-nowrap bg-coal/90 px-2 py-0.5 ${on ? '' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'}`}>{v.plate}</span>
              </button>
            </Marker>
          )
        })}
      </MapView>
      {failed && <p role="status" className="label-type absolute inset-x-4 top-4 w-fit bg-coal/90 px-3 py-2 text-amber">Street map unavailable. Demo routes are still shown.</p>}
    </div>
  )
}
