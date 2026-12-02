import clsx from 'clsx'
import type { InputHTMLAttributes, ReactNode } from 'react'

interface Chip<V extends string> {
  value: V
  label: string
  count?: number
}

/** Single-select pill row; the active chip is ink. Scrolls sideways on narrow screens. */
export function ChipGroup<V extends string>({ label, options, value, onChange }: { label: string; options: Chip<V>[]; value: V; onChange: (v: V) => void }) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label={label}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value || 'all'}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={active}
            className={clsx(
              'inline-flex shrink-0 items-center gap-2 rounded-full py-2 pr-2 pl-4 text-sm font-medium ring-1 ring-inset transition-[background-color,color,box-shadow] duration-300 ease-(--ease-out-expo)',
              o.count === undefined && 'pr-4',
              active ? 'bg-ink text-white ring-ink' : 'bg-white text-stone-700 ring-stone-200 hover:ring-ink',
            )}
          >
            {o.label}
            {o.count !== undefined && (
              <span className={clsx('min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs tabular-nums', active ? 'bg-gold text-ink' : 'bg-stone-100 text-stone-600')}>
                {o.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** Pill search box with an icon; 16px text so iOS does not zoom on focus. */
export function SearchField({ label, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className={clsx('flex items-center gap-2 rounded-full bg-white px-4 ring-1 ring-stone-200 transition-shadow duration-300 focus-within:ring-2 focus-within:ring-ink', className)}>
      <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-stone-400" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <span className="sr-only">{label}</span>
      <input type="search" className="min-w-0 flex-1 bg-transparent py-2.5 text-base placeholder:text-stone-400 focus:outline-none sm:text-sm" {...props} />
    </label>
  )
}

/** One rounded bar that holds a page's filters. */
export function Toolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={clsx('mb-5 flex flex-col gap-4 rounded-3xl border border-stone-200/80 bg-white/70 p-4 backdrop-blur-sm lg:flex-row lg:items-center lg:justify-between', className)}>{children}</div>
}
