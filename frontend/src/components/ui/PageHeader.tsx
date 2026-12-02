import type { ReactNode } from 'react'

interface Props {
  title: string
  description?: ReactNode
  actions?: ReactNode
  /** `display` = large editorial headline for top-level public pages. */
  size?: 'default' | 'display'
}

export function PageHeader({ title, description, actions, size = 'default' }: Props) {
  return (
    <div className={`flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between ${size === 'display' ? 'mb-10' : 'mb-8'}`}>
      <div>
        <h1
          className={
            size === 'display'
              ? 'max-w-3xl text-4xl leading-[1.05] font-semibold tracking-[-0.035em] text-slate-900 sm:text-5xl lg:text-6xl'
              : 'text-2xl font-semibold tracking-[-0.02em] text-slate-900 sm:text-3xl'
          }
        >
          {title}
        </h1>
        {description && <p className={`max-w-xl text-slate-500 ${size === 'display' ? 'mt-4 text-lg' : 'mt-2 text-sm'}`}>{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </div>
  )
}
