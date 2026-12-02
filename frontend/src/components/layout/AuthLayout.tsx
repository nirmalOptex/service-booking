import type { ReactNode } from 'react'
import { Link } from 'react-router'

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-brand-50 to-slate-50 px-4 py-12">
      <div className="w-full max-w-md animate-fade-in">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2 text-lg font-semibold text-slate-900">
          <span className="flex size-9 items-center justify-center rounded-lg bg-brand-600 text-white">S</span>
          ServiceHub
        </Link>
        <div className="animate-page-in rounded-2xl border border-slate-200/80 bg-white p-8 shadow-xl shadow-slate-900/5">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  )
}
