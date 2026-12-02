import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { bookingsApi } from '@/api/endpoints'
import { BOOKING_STATUSES, type Booking, type BookingStatus } from '@/api/types'
import { Button, EmptyState, ErrorState, ListSkeleton, PageHeader, Pagination, Select } from '@/components/ui'
import { BookingCard } from '@/features/bookings/BookingCard'
import { CancelBookingDialog } from '@/features/bookings/CancelBookingDialog'
import { STATUS_LABELS } from '@/lib/format'

export function MyBookingsPage() {
  const [status, setStatus] = useState<BookingStatus | ''>('')
  const [sort, setSort] = useState('-scheduled_at')
  const [page, setPage] = useState(1)
  const [cancelling, setCancelling] = useState<Booking | null>(null)

  const query = useQuery({
    queryKey: ['my-bookings', { status, sort, page }],
    queryFn: () => bookingsApi.mine({ status, sort, page, size: 10 }),
    placeholderData: keepPreviousData,
  })

  return (
    <>
      <PageHeader
        title="My bookings"
        description="Track and manage your service bookings."
        actions={
          <Link to="/services">
            <Button>New booking</Button>
          </Link>
        }
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <Select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as BookingStatus | '')
            setPage(1)
          }}
          wrapperClassName="w-48"
        >
          <option value="">All statuses</option>
          {BOOKING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </Select>
        <Select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)} wrapperClassName="w-48">
          <option value="-scheduled_at">Latest date first</option>
          <option value="scheduled_at">Earliest date first</option>
          <option value="-created_at">Recently booked</option>
        </Select>
      </div>

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState
          title={status ? `No ${STATUS_LABELS[status].toLowerCase()} bookings` : 'No bookings yet'}
          description={status ? 'Try a different status filter.' : 'Browse our services and book your first appointment.'}
          action={
            !status && (
              <Link to="/services">
                <Button>Browse services</Button>
              </Link>
            )
          }
        />
      ) : (
        <>
          <div key={`${status}-${sort}-${page}`} className="stagger space-y-3">
            {query.data.items.map((b, i) => (
              <BookingCard key={b.id} booking={b} onCancel={setCancelling} style={{ '--i': i } as CSSProperties} />
            ))}
          </div>
          <Pagination page={query.data.page} pages={query.data.pages} total={query.data.total} onChange={setPage} />
        </>
      )}
      <CancelBookingDialog booking={cancelling} onClose={() => setCancelling(null)} />
    </>
  )
}
