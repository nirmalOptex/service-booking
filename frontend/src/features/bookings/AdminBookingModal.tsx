import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { getErrorMessage } from '@/api/client'
import { adminApi } from '@/api/endpoints'
import type { BookingStatus } from '@/api/types'
import { Alert, Button, ErrorState, Input, Modal, PageLoader, StatusBadge, useToast } from '@/components/ui'
import { formatDateTime, formatDuration, formatPrice, STATUS_LABELS } from '@/lib/format'

const ACTION_LABELS: Record<BookingStatus, string> = {
  PENDING: 'Mark pending',
  CONFIRMED: 'Confirm',
  IN_PROGRESS: 'Start work',
  COMPLETED: 'Mark completed',
  CANCELLED: 'Cancel booking',
}

export function AdminBookingModal({ bookingId, onClose }: { bookingId: number | null; onClose: () => void }) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [note, setNote] = useState('')

  const query = useQuery({
    queryKey: ['admin-booking', bookingId],
    queryFn: () => adminApi.booking(bookingId!),
    enabled: bookingId != null,
  })

  const mutation = useMutation({
    mutationFn: (status: BookingStatus) => adminApi.updateStatus(bookingId!, status, note),
    onSuccess: (updated) => {
      queryClient.setQueryData(['admin-booking', bookingId], updated)
      queryClient.invalidateQueries({ queryKey: ['admin-bookings'] })
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
      setNote('')
      toast(`Booking #${updated.id} is now ${STATUS_LABELS[updated.status].toLowerCase()}.`)
    },
  })

  const close = () => {
    setNote('')
    mutation.reset()
    onClose()
  }

  const b = query.data

  return (
    <Modal open={bookingId != null} title={`Booking #${bookingId ?? ''}`} onClose={close} size="lg">
      {query.isPending ? (
        <PageLoader />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : b ? (
        <div className="space-y-6 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-base font-semibold text-slate-900">{b.service.name}</p>
              <p className="text-slate-500">
                {formatDateTime(b.scheduled_at)} · {formatDuration(b.service.duration_minutes)}
              </p>
            </div>
            <StatusBadge status={b.status} />
          </div>

          <dl className="grid gap-4 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">
            <Detail label="Customer" value={`${b.user.full_name} (${b.user.email})`} />
            <Detail label="Phone" value={b.contact_phone} />
            <Detail label="Address" value={b.address} />
            <Detail label="Price" value={formatPrice(b.price_snapshot)} />
            <Detail label="Booked on" value={formatDateTime(b.created_at)} />
            {b.notes && <Detail label="Notes" value={b.notes} />}
          </dl>

          <section>
            <h3 className="mb-2 font-semibold text-slate-900">Update status</h3>
            {b.allowed_transitions.length === 0 ? (
              <p className="text-slate-500">This booking is {STATUS_LABELS[b.status].toLowerCase()} and can no longer be changed.</p>
            ) : (
              <div className="space-y-3">
                <Input placeholder="Optional note (visible in history)" value={note} maxLength={255} onChange={(e) => setNote(e.target.value)} />
                <div className="flex flex-wrap gap-2">
                  {b.allowed_transitions.map((status) => (
                    <Button
                      key={status}
                      size="sm"
                      variant={status === 'CANCELLED' ? 'danger' : 'primary'}
                      loading={mutation.isPending && mutation.variables === status}
                      disabled={mutation.isPending}
                      onClick={() => mutation.mutate(status)}
                    >
                      {ACTION_LABELS[status]}
                    </Button>
                  ))}
                </div>
                {mutation.isError && <Alert>{getErrorMessage(mutation.error)}</Alert>}
              </div>
            )}
          </section>

          <section>
            <h3 className="mb-2 font-semibold text-slate-900">History</h3>
            <ol className="space-y-3 border-l border-slate-200 pl-4">
              {b.status_history.map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 size-2.5 rounded-full bg-brand-500 ring-4 ring-white" />
                  <div className="flex flex-wrap items-center gap-2">
                    {h.from_status && (
                      <>
                        <StatusBadge status={h.from_status} />→
                      </>
                    )}
                    <StatusBadge status={h.to_status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDateTime(h.created_at)} · by {h.changed_by?.full_name ?? 'system'}
                  </p>
                  {h.note && <p className="mt-0.5 text-slate-600">{h.note}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>
      ) : null}
    </Modal>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 break-words text-slate-900">{value}</dd>
    </div>
  )
}
