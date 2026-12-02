import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState, type CSSProperties } from 'react'
import { useSearchParams } from 'react-router'
import { servicesApi } from '@/api/endpoints'
import clsx from 'clsx'
import { Button, CardGridSkeleton, EmptyState, ErrorState, Input, Marquee, MeshPanel, Pagination, Select, SplitText } from '@/components/ui'
import { ServiceCard } from '@/features/services/ServiceCard'
import { useDebouncedValue } from '@/lib/useDebounce'

const SORTS = [
  { value: 'name', label: 'Name (A–Z)' },
  { value: 'price', label: 'Price: low to high' },
  { value: '-price', label: 'Price: high to low' },
  { value: '-created_at', label: 'Newest' },
]

export function ServicesPage() {
  // Filters live in the URL so results are shareable and survive refresh/back.
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('q') ?? '')
  const debouncedSearch = useDebouncedValue(search)

  const filters = {
    q: params.get('q') ?? '',
    category: params.get('category') ?? '',
    min_price: params.get('min_price') ?? '',
    max_price: params.get('max_price') ?? '',
    sort: params.get('sort') ?? 'name',
    page: Number(params.get('page') ?? 1),
    size: 9,
  }

  const update = (changes: Record<string, string>, resetPage = true) => {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)))
    if (resetPage) next.delete('page')
    setParams(next, { replace: true })
  }

  useEffect(() => {
    if (debouncedSearch !== (params.get('q') ?? '')) update({ q: debouncedSearch })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch])

  const categories = useQuery({ queryKey: ['service-categories'], queryFn: servicesApi.categories })
  const services = useQuery({
    queryKey: ['services', filters],
    queryFn: () => servicesApi.list(filters),
    placeholderData: keepPreviousData,
  })

  const hasFilters = filters.q || filters.category || filters.min_price || filters.max_price

  return (
    <>
      <MeshPanel className="-mx-4 mb-8 rounded-none px-5 pt-14 pb-6 sm:mx-0 sm:rounded-[2rem] sm:px-10 sm:pt-20 lg:px-14">
        <h1 className="max-w-4xl text-[2.75rem] leading-[0.95] font-semibold tracking-[-0.045em] sm:text-7xl lg:text-8xl">
          <SplitText text="Home services," />
          <br />
          <SplitText text="booked in a minute." offset={2} className="font-serif font-normal tracking-[-0.02em] text-gold italic" />
        </h1>
        <p className="mt-6 max-w-lg animate-rise text-base text-white/70 [animation-delay:450ms] sm:text-lg">
          Vetted professionals for cleaning, repairs and more. Pick a time that suits you and we handle the rest.
        </p>

        <div className="mt-8 flex max-w-xl animate-rise items-center gap-2 rounded-full bg-white/10 p-1.5 pl-5 ring-1 ring-white/15 backdrop-blur-md transition-shadow duration-300 [animation-delay:550ms] focus-within:ring-gold">
          <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-white/60" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <label htmlFor="service-search" className="sr-only">
            Search services
          </label>
          <input
            id="service-search"
            type="search"
            placeholder="What needs doing? Try “cleaning”"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-w-0 flex-1 bg-transparent py-2 text-base text-white placeholder:text-white/50 focus:outline-none"
          />
          {categories.data && (
            <span className="hidden shrink-0 rounded-full bg-gold px-4 py-2 text-sm font-semibold text-ink sm:inline">
              {categories.data.length} categories
            </span>
          )}
        </div>

        <Marquee
          items={categories.data ?? []}
          className="mt-14 border-t border-white/10 pt-5 font-display text-2xl font-medium tracking-tight text-white/80 sm:text-3xl"
        />
      </MeshPanel>

      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter by category">
          {['', ...(categories.data ?? [])].map((c) => (
            <button
              key={c || 'all'}
              onClick={() => update({ category: c })}
              aria-pressed={filters.category === c}
              className={clsx(
                'shrink-0 rounded-full px-4 py-2 text-sm font-medium ring-1 ring-inset transition-[background-color,color,box-shadow] duration-300 ease-(--ease-out-expo)',
                filters.category === c ? 'bg-ink text-white ring-ink' : 'bg-white text-stone-700 ring-stone-200 hover:ring-ink',
              )}
            >
              {c || 'All'}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1.6fr] lg:w-[30rem] lg:shrink-0">
          <Input label="Min $" type="number" min={0} value={filters.min_price} onChange={(e) => update({ min_price: e.target.value })} />
          <Input label="Max $" type="number" min={0} value={filters.max_price} onChange={(e) => update({ max_price: e.target.value })} />
          <Select label="Sort by" wrapperClassName="col-span-2 sm:col-span-1" value={filters.sort} onChange={(e) => update({ sort: e.target.value })}>
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {services.isPending ? (
        <CardGridSkeleton />
      ) : services.isError ? (
        <ErrorState error={services.error} onRetry={() => services.refetch()} />
      ) : services.data.items.length === 0 ? (
        <EmptyState
          title="No services found"
          description={hasFilters ? 'Try adjusting your search or filters.' : 'Check back soon for new services.'}
          action={
            hasFilters && (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch('')
                  setParams({}, { replace: true })
                }}
              >
                Clear filters
              </Button>
            )
          }
        />
      ) : (
        <>
          <div
            key={`${services.data.page}-${filters.q}-${filters.category}-${filters.sort}`}
            className={`stagger grid gap-4 transition-opacity duration-300 sm:grid-cols-2 lg:grid-cols-3 ${services.isFetching ? 'opacity-60' : ''}`}
          >
            {services.data.items.map((s, i) => (
              <ServiceCard key={s.id} service={s} style={{ '--i': i } as CSSProperties} />
            ))}
          </div>
          <Pagination
            page={services.data.page}
            pages={services.data.pages}
            total={services.data.total}
            onChange={(page) => update({ page: String(page) }, false)}
          />
        </>
      )}
    </>
  )
}
