import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { servicesApi } from '@/api/endpoints'
import { Button, Card, ErrorState, PageLoader, SplitText } from '@/components/ui'
import { categoryArt } from '@/lib/categoryArt'
import { useAuth } from '@/features/auth/AuthContext'
import { formatDuration, formatPrice } from '@/lib/format'

export function ServiceDetailPage() {
  const id = Number(useParams().id)
  const { user } = useAuth()
  const query = useQuery({ queryKey: ['service', id], queryFn: () => servicesApi.get(id), enabled: Number.isFinite(id) })

  if (query.isPending) return <PageLoader />
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />
  const service = query.data

  return (
    <div className="mx-auto max-w-5xl">
      <Link to="/services" className="group inline-flex items-center gap-1 text-sm text-slate-500 transition-colors hover:text-ink">
        <span className="transition-transform duration-300 ease-(--ease-out-expo) group-hover:-translate-x-1">←</span> All services
      </Link>
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className={`relative min-h-64 overflow-hidden rounded-[2rem] bg-gradient-to-br lg:min-h-[28rem] ${categoryArt(service.category)}`}>
          <span aria-hidden className="absolute right-8 -bottom-16 animate-rise font-serif text-[15rem] leading-none italic opacity-90 lg:text-[19rem]">
            {service.category.charAt(0)}
          </span>
          <span className="absolute top-5 left-5 rounded-full bg-white/85 px-3 py-1 text-xs font-medium text-ink backdrop-blur-sm">{service.category}</span>
        </div>

        <Card className="flex flex-col rounded-[2rem] p-6 sm:p-8">
          <h1 className="text-4xl leading-none font-semibold tracking-[-0.04em] text-slate-900 sm:text-5xl">
            <SplitText text={service.name} />
          </h1>
          <p className="mt-5 flex-1 whitespace-pre-line text-slate-600">{service.description || 'No description provided.'}</p>

          <dl className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-ink p-4 text-white">
              <dt className="text-xs text-white/60">Price</dt>
              <dd className="mt-1 font-display text-3xl font-semibold tracking-tight tabular-nums">{formatPrice(service.price)}</dd>
            </div>
            <div className="rounded-2xl bg-volt p-4 text-ink">
              <dt className="text-xs text-ink/60">Duration</dt>
              <dd className="mt-1 font-display text-3xl font-semibold tracking-tight">{formatDuration(service.duration_minutes)}</dd>
            </div>
          </dl>

          <div className="mt-6">
            {!service.is_active ? (
              <p className="text-sm text-slate-500">This service is currently unavailable.</p>
            ) : user?.role === 'ADMIN' ? (
              <Link to="/admin/services">
                <Button variant="secondary">Manage in admin</Button>
              </Link>
            ) : user ? (
              <Link to={`/services/${service.id}/book`}>
                <Button>Book this service</Button>
              </Link>
            ) : (
              <Link to="/login" state={{ from: `/services/${service.id}/book` }}>
                <Button>Sign in to book</Button>
              </Link>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
