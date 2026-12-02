import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { servicesApi } from '@/api/endpoints'
import { Button, Card, ErrorState, PageLoader } from '@/components/ui'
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
    <div className="mx-auto max-w-3xl">
      <Link to="/services" className="text-sm text-slate-500 hover:text-slate-700">
        ← All services
      </Link>
      <Card className="mt-4 p-6 sm:p-8">
        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">{service.category}</span>
        <h1 className="mt-3 text-2xl font-semibold text-slate-900">{service.name}</h1>
        <p className="mt-4 whitespace-pre-line text-slate-600">{service.description || 'No description provided.'}</p>

        <dl className="mt-6 grid grid-cols-2 gap-4 rounded-lg bg-slate-50 p-4">
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-500">Price</dt>
            <dd className="text-lg font-semibold text-slate-900">{formatPrice(service.price)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-500">Duration</dt>
            <dd className="text-lg font-semibold text-slate-900">{formatDuration(service.duration_minutes)}</dd>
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
  )
}
