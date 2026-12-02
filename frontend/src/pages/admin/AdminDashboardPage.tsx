import { useQuery } from '@tanstack/react-query'
import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { adminApi } from '@/api/endpoints'
import { BOOKING_STATUSES, type BookingStatus } from '@/api/types'
import { Avatar, Card, EmptyState, ErrorState, ListSkeleton, Skeleton, StatusBadge, Table } from '@/components/ui'
import { AdminHero } from '@/components/layout/AdminHero'
import { formatDateTime, formatPrice, STATUS_LABELS } from '@/lib/format'

const TILE: Record<BookingStatus, string> = {
  PENDING: 'bg-amber-100',
  CONFIRMED: 'bg-sky-100',
  IN_PROGRESS: 'bg-violet-200',
  COMPLETED: 'bg-volt',
  CANCELLED: 'bg-slate-200',
}

export function AdminDashboardPage() {
  const stats = useQuery({ queryKey: ['admin-stats'], queryFn: adminApi.stats })
  const recent = useQuery({
    queryKey: ['admin-bookings', 'recent'],
    queryFn: () => adminApi.bookings({ sort: '-created_at', size: 5 }),
  })

  if (stats.isPending)
    return (
      <Skeleton className="h-72 rounded-[2rem]" />
    )
  if (stats.isError) return <ErrorState error={stats.error} onRetry={() => stats.refetch()} />
  const s = stats.data

  return (
    <>
      <AdminHero
        title="Admin"
        accent="overview."
        description="Bookings, revenue and customers at a glance."
        stats={[
          { label: 'Total bookings', value: s.total },
          { label: 'Upcoming', value: s.upcoming },
          { label: 'Revenue (completed)', value: Number(s.revenue_completed), format: formatPrice },
          { label: 'Customers', value: s.total_customers },
        ]}
      />

      <Card className="rounded-3xl p-6">
        <h2 className="mb-4 text-lg font-semibold tracking-tight text-slate-900">Bookings by status</h2>
        <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-5">
          {BOOKING_STATUSES.map((status, i) => (
            <Link
              key={status}
              style={{ '--i': i + 4 } as CSSProperties}
              to={`/admin/bookings?status=${status}`}
              className={`lift rounded-2xl p-4 ${TILE[status]}`}
            >
              <StatusBadge status={status} />
              <p className="mt-6 font-display text-4xl font-semibold tracking-tight text-slate-900 tabular-nums">{s.by_status[status]}</p>
              <span className="sr-only">{STATUS_LABELS[status]} bookings</span>
            </Link>
          ))}
        </div>
      </Card>

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Recent bookings</h2>
          <Link to="/admin/bookings" className="text-sm font-medium text-brand-600 hover:underline">
            Manage bookings
          </Link>
        </div>
        {recent.isPending ? (
          <ListSkeleton rows={3} />
        ) : recent.isError ? (
          <ErrorState error={recent.error} onRetry={() => recent.refetch()} />
        ) : recent.data.items.length === 0 ? (
          <EmptyState title="No bookings yet" />
        ) : (
          <Table
            rows={recent.data.items}
            rowKey={(b) => b.id}
            columns={[
              { header: '#', cell: (b) => b.id },
              {
                header: 'Customer',
                cell: (b) => (
                  <span className="flex items-center gap-3">
                    <Avatar name={b.user.full_name} />
                    <span className="font-medium text-slate-900">{b.user.full_name}</span>
                  </span>
                ),
              },
              { header: 'Service', cell: (b) => b.service.name },
              { header: 'Scheduled', cell: (b) => formatDateTime(b.scheduled_at) },
              { header: 'Status', cell: (b) => <StatusBadge status={b.status} /> },
            ]}
          />
        )}
      </section>
    </>
  )
}
