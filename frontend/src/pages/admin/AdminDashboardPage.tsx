import { useQuery } from '@tanstack/react-query'
import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { adminApi } from '@/api/endpoints'
import { BOOKING_STATUSES } from '@/api/types'
import { Card, CountUp, EmptyState, ErrorState, ListSkeleton, PageHeader, Skeleton, StatCard, StatusBadge, Table } from '@/components/ui'
import { formatDateTime, formatPrice, STATUS_LABELS } from '@/lib/format'

export function AdminDashboardPage() {
  const stats = useQuery({ queryKey: ['admin-stats'], queryFn: adminApi.stats })
  const recent = useQuery({
    queryKey: ['admin-bookings', 'recent'],
    queryFn: () => adminApi.bookings({ sort: '-created_at', size: 5 }),
  })

  if (stats.isPending)
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
    )
  if (stats.isError) return <ErrorState error={stats.error} onRetry={() => stats.refetch()} />
  const s = stats.data

  return (
    <>
      <PageHeader title="Admin dashboard" description="Overview of bookings and services." />
      <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard tone="ink" style={{ '--i': 0 } as CSSProperties} label="Total bookings" value={<CountUp value={s.total} />} />
        <StatCard tone="volt" style={{ '--i': 1 } as CSSProperties} label="Upcoming" value={<CountUp value={s.upcoming} />} hint="Pending, confirmed or in progress" />
        <StatCard style={{ '--i': 2 } as CSSProperties} label="Revenue (completed)" value={<CountUp value={Number(s.revenue_completed)} format={formatPrice} />} />
        <StatCard style={{ '--i': 3 } as CSSProperties} label="Customers / active services" value={`${s.total_customers} / ${s.active_services}`} />
      </div>

      <Card className="mt-6 p-5">
        <h2 className="mb-4 text-lg font-semibold tracking-tight text-slate-900">Bookings by status</h2>
        <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-5">
          {BOOKING_STATUSES.map((status, i) => (
            <Link
              key={status}
              style={{ '--i': i + 4 } as CSSProperties}
              to={`/admin/bookings?status=${status}`}
              className="lift rounded-2xl border border-slate-200 p-4 hover:border-ink"
            >
              <StatusBadge status={status} />
              <p className="mt-3 font-display text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">{s.by_status[status]}</p>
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
              { header: 'Customer', cell: (b) => b.user.full_name },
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
