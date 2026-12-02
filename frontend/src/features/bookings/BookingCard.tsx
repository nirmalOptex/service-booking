import type { CSSProperties } from 'react'
import type { Booking } from '@/api/types'
import { Button, Card, StatusBadge } from '@/components/ui'
import { formatDateTime, formatDuration, formatPrice } from '@/lib/format'

export function BookingCard({ booking, onCancel, style }: { booking: Booking; onCancel?: (b: Booking) => void; style?: CSSProperties }) {
  return (
    <Card className="lift flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between" style={style}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold text-slate-900">{booking.service.name}</h3>
          <StatusBadge status={booking.status} />
        </div>
        <p className="mt-1 text-sm text-slate-600">
          {formatDateTime(booking.scheduled_at)} · {formatDuration(booking.service.duration_minutes)}
        </p>
        <p className="mt-1 truncate text-sm text-slate-500">{booking.address}</p>
        {booking.cancellation_reason && booking.status === 'CANCELLED' && (
          <p className="mt-1 text-xs text-slate-500">Reason: {booking.cancellation_reason}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-4 sm:flex-col sm:items-end sm:gap-2">
        <span className="font-semibold text-slate-900">{formatPrice(booking.price_snapshot)}</span>
        <span className="text-xs text-slate-400">#{booking.id}</span>
        {onCancel && booking.can_cancel && (
          <Button variant="secondary" size="sm" onClick={() => onCancel(booking)}>
            Cancel
          </Button>
        )}
      </div>
    </Card>
  )
}
