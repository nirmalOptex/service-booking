import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState, type CSSProperties } from 'react'
import { useSearchParams } from 'react-router'
import { servicesApi } from '@/api/endpoints'
import { Button, CardGridSkeleton, EmptyState, ErrorState, Input, PageHeader, Pagination, Select } from '@/components/ui'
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
      <PageHeader size="display" title="Home services, booked in a minute." description="Vetted professionals for cleaning, repairs and more. Pick a time that suits you and we handle the rest." />

      <div className="mb-8 grid gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-5">
        <Input
          label="Search"
          placeholder="e.g. cleaning"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          wrapperClassName="lg:col-span-2"
        />
        <Select label="Category" value={filters.category} onChange={(e) => update({ category: e.target.value })}>
          <option value="">All categories</option>
          {categories.data?.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <div className="grid grid-cols-2 gap-2">
          <Input label="Min $" type="number" min={0} value={filters.min_price} onChange={(e) => update({ min_price: e.target.value })} />
          <Input label="Max $" type="number" min={0} value={filters.max_price} onChange={(e) => update({ max_price: e.target.value })} />
        </div>
        <Select label="Sort by" value={filters.sort} onChange={(e) => update({ sort: e.target.value })}>
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Select>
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
