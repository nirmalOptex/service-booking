import clsx from 'clsx'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { parseISODate, toISODate } from '@/lib/dates'

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const monthFmt = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' })
const longFmt = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const shortFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/** Six Monday-first weeks covering the month, so the grid height never jumps. */
function monthGrid(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const start = addDays(first, -((first.getDay() + 6) % 7))
  return Array.from({ length: 42 }, (_, i) => addDays(start, i))
}

interface Props {
  label?: string
  value: string
  onChange: (value: string) => void
  min?: string
  max?: string
  error?: string
  placeholder?: string
  wrapperClassName?: string
}

export function DatePicker({ label, value, onChange, min, max, error, placeholder = 'Pick a date', wrapperClassName }: Props) {
  const id = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [today] = useState(() => toISODate(new Date()))
  const [focused, setFocused] = useState(value || today)
  const focusedDate = parseISODate(focused)
  const month = new Date(focusedDate.getFullYear(), focusedDate.getMonth(), 1)
  const monthKey = `${month.getFullYear()}-${month.getMonth()}`

  const disabled = (iso: string) => (!!min && iso < min) || (!!max && iso > max)

  const show = () => {
    setFocused(value || (min && today < min ? min : today))
    setOpen(true)
  }
  const close = (refocus = true) => {
    setOpen(false)
    if (refocus) triggerRef.current?.focus()
  }
  const pick = (iso: string) => {
    if (disabled(iso)) return
    onChange(iso)
    close()
  }

  // Dismiss on a press anywhere outside the picker.
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  // Keep DOM focus on the roving day while the keyboard moves it.
  useEffect(() => {
    if (open) gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${focused}"]`)?.focus()
  }, [open, focused])

  const onGridKey = (e: KeyboardEvent) => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
    if (e.key in moves) {
      e.preventDefault()
      setFocused(toISODate(addDays(focusedDate, moves[e.key])))
    } else if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault()
      const step = e.key === 'PageUp' ? -1 : 1
      setFocused(toISODate(new Date(focusedDate.getFullYear(), focusedDate.getMonth() + step, Math.min(focusedDate.getDate(), 28))))
    }
  }

  const shiftMonth = (step: number) => setFocused(toISODate(new Date(month.getFullYear(), month.getMonth() + step, 1)))

  return (
    <div ref={rootRef} className={clsx('relative', wrapperClassName)} onKeyDown={(e) => e.key === 'Escape' && open && (e.stopPropagation(), close())}>
      {label && (
        <label htmlFor={id} className="mb-1 block text-sm font-medium text-stone-700">
          {label}
        </label>
      )}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        onClick={() => (open ? close() : show())}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        className={clsx(
          'flex w-full items-center gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left text-base shadow-xs transition-[border-color,box-shadow] duration-150 sm:text-sm',
          'focus:outline-none focus-visible:ring-2',
          error ? 'border-red-400 focus-visible:ring-red-200' : open ? 'border-ink ring-2 ring-gold/60' : 'border-stone-300 focus-visible:border-ink focus-visible:ring-gold/60',
        )}
      >
        <span className={clsx('flex-1 truncate', !value && 'text-stone-400')}>{value ? shortFmt.format(parseISODate(value)) : placeholder}</span>
        <svg viewBox="0 0 20 20" className="size-4 shrink-0 text-ink" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden>
          <rect x="3" y="4.5" width="14" height="12.5" rx="2.5" />
          <path d="M3 8.5h14M7 3v3M13 3v3" strokeLinecap="round" />
        </svg>
      </button>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label={label ? `Choose ${label.toLowerCase()}` : 'Choose a date'}
          className="absolute top-full left-0 z-40 mt-2 w-[min(19rem,calc(100vw-2rem))] origin-top-left animate-pop-in rounded-2xl border border-stone-200 bg-cream p-3 shadow-[0_18px_40px_-16px_rgb(20_38_31/0.35)]"
        >
          <div className="mb-2 flex items-center justify-between px-1">
            <p key={monthKey} className="animate-fade-in font-display text-base font-semibold tracking-tight text-ink" aria-live="polite">
              {monthFmt.format(month)}
            </p>
            <div className="flex gap-1">
              {[-1, 1].map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => shiftMonth(step)}
                  aria-label={step < 0 ? 'Previous month' : 'Next month'}
                  className="grid size-8 place-items-center rounded-full text-ink transition-colors duration-150 hover:bg-paper"
                >
                  <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
                    <path d={step < 0 ? 'M10 3 5 8l5 5' : 'm6 3 5 5-5 5'} strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-7 text-center text-[11px] font-medium text-stone-400" aria-hidden>
            {WEEKDAYS.map((d) => (
              <span key={d} className="py-1">
                {d}
              </span>
            ))}
          </div>
          <div key={monthKey} ref={gridRef} onKeyDown={onGridKey} className="grid animate-fade-in grid-cols-7 gap-0.5">
            {monthGrid(month).map((d) => {
              const iso = toISODate(d)
              const outside = d.getMonth() !== month.getMonth()
              const off = disabled(iso)
              const selected = iso === value
              return (
                <button
                  key={iso}
                  type="button"
                  data-date={iso}
                  tabIndex={iso === focused ? 0 : -1}
                  disabled={off}
                  onClick={() => pick(iso)}
                  aria-label={longFmt.format(d)}
                  aria-pressed={selected}
                  aria-current={iso === today ? 'date' : undefined}
                  className={clsx(
                    'relative grid aspect-square place-items-center rounded-full text-sm tabular-nums transition-[background-color,color] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold',
                    selected ? 'bg-ink font-semibold text-cream' : off ? 'cursor-not-allowed text-stone-300' : outside ? 'text-stone-400 hover:bg-paper' : 'text-ink hover:bg-paper',
                    iso === today && !selected && 'font-semibold after:absolute after:bottom-1 after:size-1 after:rounded-full after:bg-gold',
                  )}
                >
                  {d.getDate()}
                </button>
              )
            })}
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-stone-200/80 px-1 pt-2 text-sm">
            <button type="button" onClick={() => (onChange(''), close())} className="rounded-full px-3 py-1 text-stone-500 transition-colors hover:bg-paper hover:text-ink">
              Clear
            </button>
            <button
              type="button"
              disabled={disabled(today)}
              onClick={() => pick(today)}
              className="rounded-full bg-ink px-3 py-1 font-medium text-cream transition-colors hover:bg-moss disabled:opacity-40"
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
