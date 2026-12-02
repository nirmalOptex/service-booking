import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import type { Service } from '@/api/types'
import { Card } from '@/components/ui'
import { formatDuration, formatPrice } from '@/lib/format'

export function ServiceCard({ service, style }: { service: Service; style?: CSSProperties }) {
  return (
    <Card className="lift group relative flex flex-col p-5" style={style}>
      <span className="w-fit rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">{service.category}</span>
      <h3 className="mt-3 text-lg font-semibold tracking-tight text-slate-900">
        <Link to={`/services/${service.id}`} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-500">
          {service.name}
        </Link>
      </h3>
      <p className="mt-1 line-clamp-2 flex-1 text-sm text-slate-500">{service.description || 'No description provided.'}</p>
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-xl font-semibold tracking-tight text-slate-900 tabular-nums">{formatPrice(service.price)}</p>
          <p className="text-xs text-slate-500">{formatDuration(service.duration_minutes)}</p>
        </div>
        <span
          aria-hidden
          className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-700 transition-colors duration-150 group-hover:bg-brand-600 group-hover:text-white"
        >
          View
          <svg viewBox="0 0 16 16" className="size-3.5 transition-transform duration-300 ease-(--ease-out-expo) group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M6 3l5 5-5 5" />
          </svg>
        </span>
      </div>
    </Card>
  )
}
