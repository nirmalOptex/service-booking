import clsx from 'clsx'
import type { BookingStatus } from '@/api/types'
import { STATUS_LABELS } from '@/lib/format'

const styles: Record<BookingStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800 ring-amber-600/20 before:bg-amber-500',
  CONFIRMED: 'bg-sky-50 text-sky-800 ring-sky-600/20 before:bg-sky-500',
  IN_PROGRESS: 'bg-violet-50 text-violet-800 ring-violet-600/20 before:bg-violet-500 before:animate-pulse',
  COMPLETED: 'bg-volt/40 text-ink ring-lime-700/20 before:bg-lime-600',
  CANCELLED: 'bg-slate-100 text-slate-500 ring-slate-500/20 before:bg-slate-400',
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
        active ? 'bg-volt/40 text-ink ring-lime-700/20 before:bg-lime-600' : 'bg-slate-100 text-slate-500 ring-slate-500/20 before:bg-slate-400',
      )}
    >
      {active ? 'Active' : 'Inactive'}
    </span>
  )
}
