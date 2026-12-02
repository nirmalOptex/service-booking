import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import type { Service } from '@/api/types'
import { useSpotlight } from '@/components/ui'
import { categoryArt } from '@/lib/categoryArt'
import { formatDuration, formatPrice } from '@/lib/format'

export function ServiceCard({ service, style }: { service: Service; style?: CSSProperties }) {
  const spot = useSpotlight<HTMLDivElement>()
  return (
    <div
      ref={spot.ref}
      onPointerMove={spot.onPointerMove}
      className="lift spotlight group relative flex flex-col rounded-3xl border border-slate-200/80 bg-white p-2 shadow-xs"
      style={style}
    >
      <div className={`relative h-40 overflow-hidden rounded-[1.25rem] bg-gradient-to-br ${categoryArt(service.category)}`}>
        <span
          aria-hidden
          className="absolute right-4 -bottom-12 font-serif text-[10rem] leading-none italic opacity-90 transition-transform duration-700 ease-(--ease-out-expo) group-hover:-translate-y-2 group-hover:-rotate-6"
        >
          {service.category.charAt(0)}
        </span>
        <span className="absolute top-3 left-3 rounded-full bg-white/85 px-2.5 py-1 text-xs font-medium text-ink backdrop-blur-sm">{service.category}</span>
      </div>

      <div className="flex flex-1 flex-col px-3 pt-4 pb-3">
        <h3 className="text-xl font-semibold tracking-tight text-slate-900">
          <Link to={`/services/${service.id}`} className="after:absolute after:inset-0 after:z-10 after:rounded-3xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ink">
            {service.name}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 flex-1 text-sm text-slate-500">{service.description || 'No description provided.'}</p>
        <div className="mt-5 flex items-end justify-between">
          <div>
            <p className="font-display text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">{formatPrice(service.price)}</p>
            <p className="text-xs text-slate-500">{formatDuration(service.duration_minutes)}</p>
          </div>
          <span
            aria-hidden
            className="grid size-11 place-items-center rounded-full bg-ink text-white transition-[background-color,color,transform] duration-500 ease-(--ease-out-expo) group-hover:-rotate-45 group-hover:bg-volt group-hover:text-ink"
          >
            <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M3 8h10M9 4l4 4-4 4" />
            </svg>
          </span>
        </div>
      </div>
    </div>
  )
}
