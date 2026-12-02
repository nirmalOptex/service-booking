import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { adminApi } from '@/api/endpoints'
import { BOOKING_STATUSES, type BookingStatus } from '@/api/types'
import { Button, EmptyState, ErrorState, Input, PageHeader, PageLoader, Pagination, Select, StatusBadge, Table } from '@/components/ui'
import { AdminBookingModal } from '@/features/bookings/AdminBookingModal'
import { formatDateTime, formatPrice, STATUS_LABELS } from '@/lib/format'

export function AdminBookingsPage() {
  const [params, setParams] = useSearchParams()
  const [selected, setSelected] = useState<number | null>(null)

  const filters = {
    status: (params.get('status') ?? '') as BookingStatus | '',
    date_from: params.get('date_from') ?? '',
    date_to: params.get('date_to') ?? '',
    sort: params.get('sort') ?? '-scheduled_at',
    page: Number(params.get('page') ?? 1),
    size: 10,
  }
  const invalidRange = !!filters.date_from && !!filters.date_to && filters.date_from > filters.date_to

  const update = (changes: Record<string, string>, resetPage = true) => {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)))
    if (resetPage) next.delete('page')
    setParams(next, { replace: true })
  }

  const query = useQuery({
    queryKey: ['admin-bookings', filters],
    queryFn: () => adminApi.bookings(filters),
    placeholderData: keepPreviousData,
    enabled: !invalidRange,
  })

  const hasFilters = filters.status || filters.date_from || filters.date_to

  return (
    <>
      <PageHeader title="Bookings" description="Review customer bookings and move them through their lifecycle." />

      <div className="mb-4 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-5">
        <Select label="Status" value={filters.status} onChange={(e) => update({ status: e.target.value })}>
          <option value="">All statuses</option>
          {BOOKING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </Select>
        <Input label="From" type="date" value={filters.date_from} onChange={(e) => update({ date_from: e.target.value })} />
        <Input
          label="To"
          type="date"
          value={filters.date_to}
          onChange={(e) => update({ date_to: e.target.value })}
          error={invalidRange ? '“To” must be after “From”.' : undefined}
        />
        <Select label="Sort" value={filters.sort} onChange={(e) => update({ sort: e.target.value })}>
          <option value="-scheduled_at">Latest scheduled</option>
          <option value="scheduled_at">Earliest scheduled</option>
          <option value="-created_at">Recently created</option>
        </Select>
        <div className="flex items-end">
          <Button variant="secondary" className="w-full" disabled={!hasFilters} onClick={() => setParams({}, { replace: true })}>
            Clear filters
          </Button>
        </div>
      </div>

      {invalidRange ? null : query.isPending ? (
        <PageLoader />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState title="No bookings found" description={hasFilters ? 'Try different filters.' : 'Bookings will appear here once customers book.'} />
      ) : (
        <>
          <Table
            rows={query.data.items}
            rowKey={(b) => b.id}
            onRowClick={(b) => setSelected(b.id)}
            columns={[
              { header: '#', cell: (b) => <span className="text-slate-400">{b.id}</span> },
              {
                header: 'Customer',
                cell: (b) => (
                  <div>
                    <p className="font-medium text-slate-900">{b.user.full_name}</p>
                    <p className="text-xs text-slate-500">{b.user.email}</p>
                  </div>
                ),
              },
              { header: 'Service', cell: (b) => b.service.name },
              { header: 'Scheduled', cell: (b) => formatDateTime(b.scheduled_at) },
              { header: 'Price', cell: (b) => formatPrice(b.price_snapshot) },
              { header: 'Status', cell: (b) => <StatusBadge status={b.status} /> },
              {
                header: '',
                className: 'text-right',
                cell: (b) => (
                  <Button size="sm" variant="ghost" onClick={() => setSelected(b.id)}>
                    Manage
                  </Button>
                ),
              },
            ]}
          />
          <Pagination
            page={query.data.page}
            pages={query.data.pages}
            total={query.data.total}
            onChange={(page) => update({ page: String(page) }, false)}
          />
        </>
      )}

      <AdminBookingModal bookingId={selected} onClose={() => setSelected(null)} />
    </>
  )
}
