import type { CSSProperties, ReactNode } from 'react'
import { Card } from './Card'

export function StatCard({ label, value, hint, style }: { label: string; value: ReactNode; hint?: string; style?: CSSProperties }) {
  return (
    <Card className="p-5" style={style}>
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </Card>
  )
}
