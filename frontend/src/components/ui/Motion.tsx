import clsx from 'clsx'
import { Fragment, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Headline whose words rise out of a mask. Screen readers get the plain sentence. */
export function SplitText({ text, offset = 0, className }: { text: string; offset?: number; className?: string }) {
  const words = text.split(' ')
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((w, i) => (
          <Fragment key={i}>
            {/* The space sits outside the clipping box, where an inline-block would swallow it. */}
            {i > 0 && ' '}
            <span className="word">
              <span style={{ '--i': i + offset } as CSSProperties}>{w}</span>
            </span>
          </Fragment>
        ))}
      </span>
    </span>
  )
}

/** Counts from 0 to `value` once, eased; renders the final value straight away under reduced motion. */
export function CountUp({ value, format = String, duration = 1100 }: { value: number; format?: (n: number) => string; duration?: number }) {
  const [shown, setShown] = useState(() => (reducedMotion() ? value : 0))
  useEffect(() => {
    if (reducedMotion()) return
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1)
      setShown(value * (1 - Math.pow(1 - t, 4)))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, duration])
  return <>{format(Number.isInteger(value) ? Math.round(shown) : shown)}</>
}

/** Dark panel with drifting colour blobs and film grain. */
export function MeshPanel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={clsx('mesh grain', className)}>
      <span aria-hidden className="mesh-blob -top-40 -left-32 size-[34rem] [--blob:var(--color-gold)] opacity-45" />
      <span aria-hidden className="mesh-blob top-0 -right-40 size-[40rem] [--blob:var(--color-moss)] [animation-delay:-6s]" />
      <span aria-hidden className="mesh-blob -bottom-48 left-1/4 size-[30rem] [--blob:var(--color-sage)] opacity-35 [animation-delay:-12s]" />
      {children}
    </div>
  )
}

/** Decorative ticker; content is duplicated so the loop is seamless. */
export function Marquee({ items, className }: { items: string[]; className?: string }) {
  if (!items.length) return null
  const row = (hidden: boolean) => (
    <ul className="flex shrink-0" aria-hidden={hidden || undefined}>
      {items.map((item, i) => (
        <li key={i} className="flex items-center gap-6 pr-6">
          {item}
          <span className="size-2 rounded-full bg-gold" />
        </li>
      ))}
    </ul>
  )
  return (
    <div className={clsx('overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]', className)} aria-hidden>
      <div className="marquee">
        {row(false)}
        {row(true)}
      </div>
    </div>
  )
}

/** Tracks the pointer inside an element as --x/--y for the `.spotlight` glow, without re-rendering. */
// eslint-disable-next-line react-refresh/only-export-components
export function useSpotlight<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const onPointerMove = (e: PointerEvent<T>) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    el.style.setProperty('--x', `${e.clientX - r.left}px`)
    el.style.setProperty('--y', `${e.clientY - r.top}px`)
  }
  return { ref, onPointerMove }
}
