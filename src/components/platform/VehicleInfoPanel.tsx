import { ChevronLeft, ChevronRight, MapPin, Route } from 'lucide-react'
import { StatusMark } from '@/components/dashboard/StatusMark'
import type { DemoTrip, DemoVehicle } from '@/lib/demo/fleet'

const SIGNAL = ['No signal', 'Weak', 'Fair', 'Good', 'Excellent']
export const minutes = (clock: string) => { const [h = 0, m = 0] = clock.split(':').map(Number); return h * 60 + m }
export const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(Math.floor(min % 60)).padStart(2, '0')}`

const Facts = ({ rows }: { rows: [string, string][] }) => (
  <dl className="grid grid-cols-2 gap-px border border-line bg-line">
    {rows.map(([k, v]) => <div key={k} className="bg-panel px-3 py-2.5"><dt className="text-xs text-mute">{k}</dt><dd className="mt-0.5 tabular-nums">{v}</dd></div>)}
  </dl>
)

type Props = { vehicle: DemoVehicle; trip: DemoTrip; replay: boolean; /** 0..1 through the replayed trip */ progress: number; onStep: (by: 1 | -1) => void; onReplay: () => void; onClose: () => void }

/** Everything here exists in the real app: the live map panel, the tracker card and the trip view. */
export function VehicleInfoPanel({ vehicle: v, trip, replay, progress, onStep, onReplay, onClose }: Props) {
  const from = minutes(trip.start), total = minutes(trip.end) - from, driving = total - trip.idleMin, arrow = 'grid size-11 shrink-0 place-items-center border border-line hover:bg-raised'
  return (
    <div className="flex h-full flex-col gap-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div aria-live="polite"><h4 className="font-mono text-lg leading-tight">{v.plate}</h4><p className="text-sm text-mute">{v.name}, {v.driver}</p></div>
        {!replay && <p className="text-right whitespace-nowrap">{v.status === 'offline' ? <span className="text-mute">Offline</span> : <><b className="font-display text-3xl leading-none font-medium tabular-nums">{v.speed}</b> <span className="text-sm text-mute">km/h</span></>}</p>}
      </div>
      {replay ? (
        <>
          <p className="text-sm text-mute">{trip.day}, {trip.start} to {trip.end}</p>
          <ol className="space-y-3 border-l border-line pl-4 text-sm">
            {([['Start', trip.from, trip.start], ['End', trip.to, trip.end]] as const).map(([k, place, at]) => <li key={k} className="relative before:absolute before:top-1.5 before:-left-[1.3rem] before:size-2 before:rounded-full before:bg-brand"><span className="flex justify-between gap-3"><span className="text-mute">{k}</span><span className="tabular-nums">{at}</span></span>{place}</li>)}
          </ol>
          <Facts rows={[['Distance', `${trip.km} km`], ['Driving time', `${driving} min`], ['Top speed', `${trip.max} km/h`], ['Average speed', `${Math.round(trip.km / (driving / 60))} km/h`]]} />
          <p className="text-sm text-mute">Replay at <span className="text-white tabular-nums">{clock(from + total * progress)}</span>, <span className="text-white tabular-nums">{(trip.km * progress).toFixed(1)} km</span> along</p>
          <button type="button" onClick={onClose} className="mt-auto min-h-11 border border-line px-4 font-display hover:bg-raised">Back to live position</button>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 text-sm"><StatusMark status={v.status} /><span className="text-mute">Last update: {v.lastSeen === 'Now' ? 'just now' : v.lastSeen}</span></div>
          <p className="flex gap-2 text-sm"><MapPin aria-hidden size={16} className="mt-0.5 shrink-0 text-signal" /><span><span className="sr-only">Last reported position: </span>{v.place}</span></p>
          <Facts rows={[['Ignition', v.ignition ? 'On' : 'Off'], ['Today', `${Math.round(v.todayKm)} km`], ['Tracker battery', `${v.batteryPercent}%`], ['Mobile signal', SIGNAL[v.gsmSignal]!], ['Satellites', String(v.satellites)], ['Next service', `In ${v.serviceDays} days`]]} />
          <div className="mt-auto flex gap-2">
            <button type="button" aria-label="Previous vehicle" onClick={() => onStep(-1)} className={arrow}><ChevronLeft aria-hidden size={18} /></button>
            <button type="button" onClick={onReplay} className="flex min-h-11 grow items-center justify-center gap-2 rounded-[3px] bg-brand px-3 font-display font-medium text-coal hover:bg-brand-dark"><Route aria-hidden size={18} />Replay a trip</button>
            <button type="button" aria-label="Next vehicle" onClick={() => onStep(1)} className={arrow}><ChevronRight aria-hidden size={18} /></button>
          </div>
        </>
      )}
    </div>
  )
}
