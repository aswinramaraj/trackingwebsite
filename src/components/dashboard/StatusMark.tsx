import { CircleOff, Navigation, Square } from 'lucide-react'
import { statusMeta, type Status } from '@/lib/demo/fleet'

const icons = { moving: Navigation, stopped: Square, offline: CircleOff }
/** Status is always icon + word, never colour alone. */
export function StatusMark({ status }: { status: Status }) {
  const Icon = icons[status], m = statusMeta[status]
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm"><Icon aria-hidden size={15} color={m.color} />{m.label}</span>
}
