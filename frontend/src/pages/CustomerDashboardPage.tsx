import { useQueries } from '@tanstack/react-query'
import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { bookingsApi, servicesApi } from '@/api/endpoints'
import { Button, CountUp, EmptyState, ErrorState, ListSkeleton, Skeleton, SplitText, StatCard } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthContext'
import { BookingCard } from '@/features/bookings/BookingCard'
import { ServiceCard } from '@/features/services/ServiceCard'

export function CustomerDashboardPage() {
  const { user } = useAuth()
  const [upcoming, pending, completed, featured] = useQueries({
    queries: [
      // Soonest first; the backend returns only this customer's bookings.
      { queryKey: ['my-bookings', 'upcoming'], queryFn: () => bookingsApi.mine({ status: 'CONFIRMED', sort: 'scheduled_at', size: 3 }) },
      { queryKey: ['my-bookings', 'pending'], queryFn: () => bookingsApi.mine({ status: 'PENDING', sort: 'scheduled_at', size: 3 }) },
      { queryKey: ['my-bookings', 'completed-count'], queryFn: () => bookingsApi.mine({ status: 'COMPLETED', size: 1 }) },
      { queryKey: ['services', 'featured'], queryFn: () => servicesApi.list({ sort: '-created_at', size: 3 }) },
    ],
  })

  const loading = upcoming.isPending || pending.isPending || completed.isPending
  const error = upcoming.error || pending.error || completed.error
  const nextBookings = [...(upcoming.data?.items ?? []), ...(pending.data?.items ?? [])]
    .filter((b) => new Date(b.scheduled_at) > new Date())
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
    .slice(0, 3)

  return (
    <>
      <div className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-5xl leading-[0.95] font-semibold tracking-[-0.045em] text-slate-900 sm:text-7xl">
            <SplitText text="Hi," />{' '}
            <SplitText text={user?.full_name.split(' ')[0] ?? ''} offset={1} className="font-serif font-normal tracking-[-0.02em] italic" />
          </h1>
          <p className="mt-3 animate-rise text-slate-500 [animation-delay:300ms]">Here’s what’s happening with your bookings.</p>
        </div>
        <Link to="/services" className="animate-rise [animation-delay:350ms]">
          <Button>Book a service</Button>
        </Link>
      </div>

      {loading ? (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-36 rounded-3xl" />
            ))}
          </div>
          <ListSkeleton rows={2} />
        </div>
      ) : error ? (
        <ErrorState error={error} />
      ) : (
        <>
          <div className="stagger grid gap-4 sm:grid-cols-3">
            <StatCard tone="ink" style={{ '--i': 0 } as CSSProperties} label="Confirmed" value={<CountUp value={upcoming.data?.total ?? 0} />} hint="Scheduled with a professional" />
            <StatCard tone="volt" style={{ '--i': 1 } as CSSProperties} label="Awaiting confirmation" value={<CountUp value={pending.data?.total ?? 0} />} />
            <StatCard style={{ '--i': 2 } as CSSProperties} label="Completed" value={<CountUp value={completed.data?.total ?? 0} />} />
          </div>

          <section className="mt-12">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Upcoming</h2>
              <Link to="/bookings" className="text-sm font-medium text-brand-600 hover:underline">
                View all
              </Link>
            </div>
            {nextBookings.length ? (
              <div className="stagger space-y-3">
                {nextBookings.map((b, i) => (
                  <BookingCard key={b.id} booking={b} style={{ '--i': i + 3 } as CSSProperties} />
                ))}
              </div>
            ) : (
              <EmptyState title="No upcoming bookings" description="When you book a service it will show up here." />
            )}
          </section>
        </>
      )}

      {!!featured.data?.items.length && (
        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-semibold tracking-tight text-slate-900">New services</h2>
          <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.data.items.map((s, i) => (
              <ServiceCard key={s.id} service={s} style={{ '--i': i + 5 } as CSSProperties} />
            ))}
          </div>
        </section>
      )}
    </>
  )
}
