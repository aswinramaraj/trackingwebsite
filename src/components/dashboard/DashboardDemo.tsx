'use client'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Bell, ChartColumn, LayoutDashboard, Route, TriangleAlert, Truck } from 'lucide-react'
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { DemoBadge } from '@/components/ui'
import { alerts, trips, vehicles, week, type DemoVehicle, type Status } from '@/lib/demo/fleet'
import { DistanceChart } from './DistanceChart'
import { StatusMark } from './StatusMark'

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard }, { id: 'vehicles', label: 'Vehicles', icon: Truck }, { id: 'trips', label: 'Trips', icon: Route },
  { id: 'alerts', label: 'Alerts', icon: Bell }, { id: 'reports', label: 'Reports', icon: ChartColumn },
] as const
type Tab = (typeof TABS)[number]['id']
const byId = (id: string) => vehicles.find((v) => v.id === id)!
const kmToday = vehicles.reduce((a, v) => a + v.todayKm, 0), tripsToday = vehicles.reduce((a, v) => a + v.trips, 0)

function Table({ caption, head, rows }: { caption: string; head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full min-w-[38rem] text-left text-[0.9375rem]">
        <caption className="sr-only">{caption}</caption>
        <thead><tr>{head.map((h) => <th key={h} scope="col" className="border-b border-line pr-4 pb-3 text-sm font-normal text-mute">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-line/60 transition-colors hover:bg-graphite/50">{r.map((c, k) => <td key={k} className="py-3.5 pr-4 tabular-nums">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

function Alerts() {
  return (
    <ul>
      {alerts.map((a) => (
        <li key={a.id} className="grid grid-cols-[1.5rem_1fr_auto] items-start gap-3 border-b border-line/60 py-3.5">
          {a.severe ? <TriangleAlert aria-label="Needs attention" size={18} className="mt-1 text-alert" /> : <Bell aria-hidden size={18} className="mt-1 text-mute" />}
          <span><span className="block">{a.type}: {byId(a.vehicle).name}</span><span className="text-sm text-mute">{a.text}</span></span>
          <time className="label-type text-mute">{a.time}</time>
        </li>
      ))}
    </ul>
  )
}

function Overview() {
  const count = (s: Status) => vehicles.filter((v) => v.status === s).length
  const kpis = [['Vehicles', String(vehicles.length)], ['Distance today', `${kmToday.toFixed(1)} km`], ['Trips today', String(tripsToday)], ['Need attention', String(alerts.filter((a) => a.severe).length)]]
  return (
    <>
      <dl className="grid grid-cols-2 border-b border-line xl:grid-cols-4">
        {kpis.map(([k, v]) => <div key={k} className="flex flex-col-reverse justify-end pb-6"><dt className="text-sm text-mute">{k}</dt><dd className="font-display text-3xl">{v}</dd></div>)}
      </dl>
      <ul className="flex flex-wrap gap-x-7 gap-y-2 border-b border-line py-4">
        {(['moving', 'stopped', 'offline'] as const).map((s) => <li key={s} className="flex items-center gap-2"><StatusMark status={s} /><span className="tabular-nums">{count(s)}</span></li>)}
      </ul>
      <div className="grid gap-10 pt-6 xl:grid-cols-2"><DistanceChart data={week} /><div><h4 className="mb-2 font-display text-lg">Latest alerts</h4><Alerts /></div></div>
    </>
  )
}

function Vehicles() {
  const [sel, setSel] = useState<DemoVehicle>(vehicles[0]!)
  const facts: [string, ReactNode][] = [
    ['Status', <StatusMark key="s" status={sel.status} />], ['Speed', `${sel.speed} km/h`], ['Ignition', sel.ignition ? 'On' : 'Off'], ['Tracker battery', `${sel.batteryPercent}%`],
    ['Mobile signal', `${sel.gsmSignal} of 4`], ['Satellites', sel.satellites], ['Main driver', sel.driver], ['Distance today', `${sel.todayKm} km`], ['Next service', `In ${sel.serviceDays} days`], ['Last seen', sel.lastSeen],
  ]
  return (
    <div className="grid gap-8 lg:grid-cols-[15rem_1fr]">
      <ul aria-label="Choose a vehicle">
        {vehicles.map((v) => <li key={v.id}><button type="button" aria-pressed={v.id === sel.id} onClick={() => setSel(v)} className="flex w-full justify-between gap-3 border-b border-l-2 border-line/60 border-l-transparent py-3 pr-2 pl-3 text-left hover:bg-graphite aria-pressed:border-l-cyan aria-pressed:bg-graphite">{v.name}<StatusMark status={v.status} /></button></li>)}
      </ul>
      <div aria-live="polite">
        <h4 className="font-display text-2xl">{sel.name}</h4><p className="label-type mt-1 text-mute">{sel.plate}, {sel.kind}</p>
        <dl className="mt-6 grid gap-x-10 sm:grid-cols-2">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-line/60 py-3"><dt className="text-mute">{k}</dt><dd className="tabular-nums">{v}</dd></div>)}</dl>
      </div>
    </div>
  )
}

const panels: Record<Tab, () => ReactNode> = {
  overview: () => <Overview />, vehicles: () => <Vehicles />, alerts: () => <Alerts />,
  trips: () => <Table caption="Trips today" head={['Vehicle', 'From', 'To', 'Time', 'Distance', 'Top speed', 'Idle']} rows={trips.filter((t) => t.day === 'Today').map((t) => [byId(t.vehicle).name, t.from, t.to, `${t.start} to ${t.end}`, `${t.km} km`, `${t.max} km/h`, `${t.idleMin} min`])} />,
  reports: () => <><DistanceChart data={week} /><div className="mt-8"><Table caption="Daily report per vehicle" head={['Vehicle', 'Distance today', 'Trips', 'Main driver', 'Next service']} rows={vehicles.map((v) => [v.name, `${v.todayKm} km`, v.trips, v.driver, `In ${v.serviceDays} days`])} /></div></>,
}

export function DashboardDemo() {
  const [tab, setTab] = useState<Tab>('overview'), refs = useRef<(HTMLButtonElement | null)[]>([]), still = useReducedMotion()
  const keys = (e: KeyboardEvent, i: number) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!d) return
    e.preventDefault()
    const n = (i + d + TABS.length) % TABS.length
    setTab(TABS[n]!.id); refs.current[n]?.focus()
  }
  return (
    <div className="border border-line bg-navy text-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4"><p className="font-display text-lg">Fleet overview</p><DemoBadge>Demonstration data</DemoBadge></div>
      <div className="md:grid md:grid-cols-[12rem_1fr]">
        <div role="tablist" aria-label="Dashboard sections" className="flex overflow-x-auto border-b border-line md:flex-col md:border-r md:border-b-0 md:py-3">
          {TABS.map((t, i) => (
            <button key={t.id} ref={(el) => { refs.current[i] = el }} type="button" role="tab" id={`tab-${t.id}`} aria-controls={`panel-${t.id}`} aria-selected={tab === t.id} tabIndex={tab === t.id ? 0 : -1} onKeyDown={(e) => keys(e, i)} onClick={() => setTab(t.id)}
              className="relative flex min-h-12 items-center gap-3 px-4 text-mute transition-colors hover:text-white aria-selected:text-white">
              {tab === t.id && <motion.span layoutId="dash-tab" transition={{ duration: still ? 0 : 0.25 }} className="absolute inset-x-0 bottom-0 h-0.5 bg-cyan md:inset-x-auto md:inset-y-0 md:left-0 md:h-auto md:w-0.5" />}
              <t.icon aria-hidden size={18} />{t.label}
            </button>
          ))}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} initial={{ opacity: 0, y: still ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="min-h-[32rem] min-w-0 p-4 md:p-7">{panels[tab]()}</motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
