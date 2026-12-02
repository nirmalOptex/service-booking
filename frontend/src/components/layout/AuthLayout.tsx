import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { servicesApi } from '@/api/endpoints'
import { Marquee, MeshPanel, SplitText } from '@/components/ui'

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  const categories = useQuery({ queryKey: ['service-categories'], queryFn: servicesApi.categories })

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <MeshPanel className="hidden flex-col justify-between p-12 lg:flex">
        <Link to="/" className="flex items-center gap-2 text-white">
          <span className="flex size-9 items-center justify-center rounded-full bg-volt font-serif text-xl text-ink italic">S</span>
          <span className="font-display text-lg font-semibold tracking-[-0.03em]">ServiceHub</span>
        </Link>
        <div>
          <p className="font-display text-6xl leading-[0.95] font-semibold tracking-[-0.045em] xl:text-7xl">
            <SplitText text="Trusted pros" />
            <br />
            <SplitText text="for every corner" offset={2} />
            <br />
            <SplitText text="of your home." offset={5} className="font-serif font-normal tracking-[-0.02em] text-volt italic" />
          </p>
          <Marquee items={categories.data ?? []} className="mt-12 font-display text-2xl text-white/70" />
        </div>
      </MeshPanel>

      <div className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-10 flex items-center gap-2 text-slate-900 lg:hidden">
            <span className="flex size-9 items-center justify-center rounded-full bg-ink font-serif text-xl text-volt italic">S</span>
            <span className="font-display text-lg font-semibold tracking-[-0.03em]">ServiceHub</span>
          </Link>
          <div className="animate-page-in">
            <h1 className="text-4xl font-semibold tracking-[-0.04em] text-slate-900 sm:text-5xl">{title}</h1>
            <p className="mt-2 text-slate-500">{subtitle}</p>
            <div className="mt-8">{children}</div>
          </div>
        </div>
      </div>
    </div>
  )
}
