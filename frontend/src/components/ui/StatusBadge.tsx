import clsx from 'clsx'
import type { BookingStatus } from '@/api/types'
import { STATUS_LABELS } from '@/lib/format'

const styles: Record<BookingStatus, string> = {
  PENDING: 'bg-gold/20 text-[#7a5410] ring-gold/40 before:bg-gold',
  CONFIRMED: 'bg-sage/20 text-moss ring-sage/40 before:bg-sage',
  IN_PROGRESS: 'bg-clay/15 text-[#7a4527] ring-clay/30 before:bg-clay before:animate-pulse',
  COMPLETED: 'bg-moss text-cream ring-moss before:bg-gold',
  CANCELLED: 'bg-stone-100 text-stone-500 ring-stone-400/30 before:bg-stone-400',
}

export function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset before:size-1.5 before:rounded-full', styles[status])}>
      {STATUS_LABELS[status]}
    </span>
  )
}

export function ActiveBadge({ active }: { active: boolean }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset before:size-1.5 before:rounded-full',
        active ? 'bg-sage/20 text-moss ring-sage/40 before:bg-sage' : 'bg-stone-100 text-stone-500 ring-stone-500/20 before:bg-stone-400',
      )}
    >
      {active ? 'Active' : 'Inactive'}
    </span>
  )
}
