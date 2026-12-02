import clsx from 'clsx'
import type { CSSProperties, ReactNode } from 'react'

const tones = {
  default: 'border border-slate-200/80 bg-white text-slate-900',
  ink: 'bg-ink text-white',
  volt: 'bg-volt text-ink',
}

export function StatCard({
  label,
  value,
  hint,
  style,
  tone = 'default',
}: {
  label: string
  value: ReactNode
  hint?: string
  style?: CSSProperties
  tone?: keyof typeof tones
}) {
  return (
    <div className={clsx('lift flex min-h-36 flex-col justify-between rounded-3xl p-6 shadow-xs', tones[tone])} style={style}>
      <p className={clsx('text-sm font-medium', tone === 'default' ? 'text-slate-500' : 'opacity-70')}>{label}</p>
      <div>
        <p className="mt-4 font-display text-5xl font-semibold tracking-[-0.04em]">{value}</p>
        {hint && <p className={clsx('mt-1 text-xs', tone === 'default' ? 'text-slate-400' : 'opacity-60')}>{hint}</p>}
      </div>
    </div>
  )
}
