import clsx from 'clsx'

const TONES = ['bg-gold text-ink', 'bg-ink text-gold', 'bg-sage text-ink', 'bg-moss text-cream', 'bg-sand text-ink', 'bg-clay text-cream']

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
