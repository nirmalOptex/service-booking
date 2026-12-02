import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { adminApi } from '@/api/endpoints'
import { BOOKING_STATUSES, type BookingStatus } from '@/api/types'
import { Avatar, Button, ChipGroup, DatePicker, EmptyState, ErrorState, ListSkeleton, Pagination, Select, StatusBadge, Table, Toolbar } from '@/components/ui'
import { categoryArt } from '@/lib/categoryArt'
import { AdminHero } from '@/components/layout/AdminHero'
import { AdminBookingModal } from '@/features/bookings/AdminBookingModal'
import { formatDate, formatPrice, formatTime, STATUS_LABELS } from '@/lib/format'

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

  // Same cache entry as the dashboard, so the chip counts are free after the first visit.
  const stats = useQuery({ queryKey: ['admin-stats'], queryFn: adminApi.stats })

  const hasFilters = filters.status || filters.date_from || filters.date_to

  return (
    <>
      <AdminHero
        title="Bookings"
        accent="in motion."
        description="Review customer bookings and move them through their lifecycle."
        stats={[
          { label: 'Total bookings', value: stats.data?.total },
          { label: 'Upcoming', value: stats.data?.upcoming },
          { label: 'Revenue (completed)', value: stats.data && Number(stats.data.revenue_completed), format: formatPrice },
        ]}
      />

      <div className="mb-4">
        <ChipGroup
          label="Filter by status"
          value={filters.status}
          onChange={(v) => update({ status: v })}
          options={[
            { value: '' as const, label: 'All', count: stats.data?.total },
            ...BOOKING_STATUSES.map((st) => ({ value: st, label: STATUS_LABELS[st], count: stats.data?.by_status[st] })),
          ]}
        />
      </div>

      <Toolbar className="lg:items-end">
        <div className="grid flex-1 gap-3 sm:grid-cols-3">
          <DatePicker label="From" value={filters.date_from} max={filters.date_to || undefined} onChange={(v) => update({ date_from: v })} placeholder="Any date" />
          <DatePicker
            label="To"
            value={filters.date_to}
            min={filters.date_from || undefined}
            onChange={(v) => update({ date_to: v })}
            placeholder="Any date"
            error={invalidRange ? '“To” must be after “From”.' : undefined}
          />
          <Select label="Sort" value={filters.sort} onChange={(e) => update({ sort: e.target.value })}>
            <option value="-scheduled_at">Latest scheduled</option>
            <option value="scheduled_at">Earliest scheduled</option>
            <option value="-created_at">Recently created</option>
          </Select>
        </div>
        <Button variant="ghost" disabled={!hasFilters} onClick={() => setParams({}, { replace: true })}>
          Clear filters
        </Button>
      </Toolbar>

      {invalidRange ? null : query.isPending ? (
        <ListSkeleton rows={4} />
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
              { header: '#', cell: (b) => <span className="font-mono text-xs text-stone-400">#{b.id}</span> },
              {
                header: 'Customer',
                cell: (b) => (
                  <div className="flex items-center gap-3">
                    <Avatar name={b.user.full_name} />
                    <div>
                      <p className="font-medium text-ink">{b.user.full_name}</p>
                      <p className="text-xs text-stone-500">{b.user.email}</p>
                    </div>
                  </div>
                ),
              },
              {
                header: 'Service',
                cell: (b) => (
                  <span className="inline-flex items-center gap-2">
                    <span aria-hidden className={`size-2.5 rounded-full bg-gradient-to-br ${categoryArt(b.service.category)}`} />
                    {b.service.name}
                  </span>
                ),
              },
              {
                header: 'Scheduled',
                cell: (b) => (
                  <div>
                    <p className="text-ink">{formatDate(b.scheduled_at)}</p>
                    <p className="text-xs text-stone-500">{formatTime(b.scheduled_at)}</p>
                  </div>
                ),
              },
              { header: 'Price', cell: (b) => <span className="font-display text-base font-semibold text-ink tabular-nums">{formatPrice(b.price_snapshot)}</span> },
              { header: 'Status', cell: (b) => <StatusBadge status={b.status} /> },
              {
                header: '',
                className: 'text-right',
                cell: (b) => (
                  <button
                    onClick={() => setSelected(b.id)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-ink py-1.5 pr-2 pl-3.5 text-xs font-medium text-white transition-colors duration-300 group-hover/row:bg-gold group-hover/row:text-ink"
                  >
                    Manage
                    <svg viewBox="0 0 16 16" className="size-3.5 transition-transform duration-300 ease-(--ease-out-expo) group-hover/row:transtone-x-0.5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                      <path d="M3 8h10M9 4l4 4-4 4" />
                    </svg>
                  </button>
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
