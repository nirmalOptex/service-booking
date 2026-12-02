import type { CSSProperties, ReactNode } from 'react'
import { CountUp, MeshPanel, SplitText } from '@/components/ui'

export interface HeroStat {
  label: string
  value: number | undefined
  format?: (n: number) => string
}

/** Dark animated header for admin pages: title, one line of context, live figures and actions. */
export function AdminHero({ title, accent, description, stats, actions }: { title: string; accent?: string; description: string; stats: HeroStat[]; actions?: ReactNode }) {
  const titleWords = title.split(' ').length
  return (
    <MeshPanel className="-mx-4 mb-6 rounded-none px-5 py-8 sm:mx-0 sm:rounded-[2rem] sm:px-10 sm:py-10">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-5xl leading-[0.95] font-semibold tracking-[-0.045em] sm:text-6xl">
            <SplitText text={title} />
            {accent && (
              <>
                {' '}
                <SplitText text={accent} offset={titleWords} className="font-serif font-normal tracking-[-0.02em] text-gold italic" />
              </>
            )}
          </h1>
          <p className="mt-3 max-w-md animate-rise text-white/60 [animation-delay:300ms]">{description}</p>
        </div>
        {actions && <div className="animate-rise [animation-delay:350ms]">{actions}</div>}
      </div>

      <dl className={`stagger mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/10 [&>:last-child:nth-child(odd)]:col-span-2 sm:[&>:last-child:nth-child(odd)]:col-span-1 ${stats.length === 4 ? 'lg:grid-cols-4' : 'sm:grid-cols-3'}`}>
        {stats.map((s, i) => (
          <div key={s.label} style={{ '--i': i + 3 } as CSSProperties} className="bg-ink/55 p-4 sm:p-5">
            <dt className="text-xs text-white/50">{s.label}</dt>
            <dd className="mt-1 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              {s.value === undefined ? <span className="text-white/30">–</span> : <CountUp value={s.value} format={s.format} />}
            </dd>
          </div>
        ))}
      </dl>
    </MeshPanel>
  )
}
