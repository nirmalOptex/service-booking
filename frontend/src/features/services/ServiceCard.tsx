import { Link } from 'react-router'
import type { Service } from '@/api/types'
import { Card } from '@/components/ui'
import { formatDuration, formatPrice } from '@/lib/format'

export function ServiceCard({ service }: { service: Service }) {
  return (
    <Card className="flex flex-col p-5 transition-shadow hover:shadow-md">
      <span className="w-fit rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">{service.category}</span>
      <h3 className="mt-3 text-base font-semibold text-slate-900">
        <Link to={`/services/${service.id}`} className="hover:underline">
          {service.name}
        </Link>
      </h3>
      <p className="mt-1 line-clamp-2 flex-1 text-sm text-slate-500">{service.description || 'No description provided.'}</p>
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-lg font-semibold text-slate-900">{formatPrice(service.price)}</p>
          <p className="text-xs text-slate-500">{formatDuration(service.duration_minutes)}</p>
        </div>
        <Link
          to={`/services/${service.id}`}
          className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
        >
          View
        </Link>
      </div>
    </Card>
  )
}
