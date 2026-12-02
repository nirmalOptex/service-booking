import clsx from 'clsx'

const TONES = ['bg-volt text-ink', 'bg-ink text-volt', 'bg-violet-500 text-white', 'bg-orange-400 text-ink', 'bg-sky-300 text-ink', 'bg-emerald-500 text-white']

/** Initials in a colour picked from the name, so the same person always looks the same. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
  let h = 0
  for (const ch of name) h = (h * 40 + ch.charCodeAt(0)) >>> 0
  return (
    <span aria-hidden className={clsx('inline-grid size-9 shrink-0 place-items-center rounded-full font-display text-sm font-semibold', TONES[h % TONES.length], className)}>
      {initials || '?'}
    </span>
  )
}
