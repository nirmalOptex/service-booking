import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { getErrorMessage } from '@/api/client'
import { servicesApi } from '@/api/endpoints'
import type { Service } from '@/api/types'
import { ActiveBadge, Alert, Button, ChipGroup, ConfirmDialog, EmptyState, ErrorState, ListSkeleton, Pagination, SearchField, Table, Toolbar, useToast } from '@/components/ui'
import { categoryArt } from '@/lib/categoryArt'
import { AdminHero } from '@/components/layout/AdminHero'
import { ServiceFormModal } from '@/features/services/ServiceFormModal'
import { formatDuration, formatPrice } from '@/lib/format'
import { useDebouncedValue } from '@/lib/useDebounce'

export function AdminServicesPage() {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const q = useDebouncedValue(search)
  const [active, setActive] = useState<'' | 'true' | 'false'>('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Service | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [formKey, setFormKey] = useState(0)
  const [deleting, setDeleting] = useState<Service | null>(null)

  const query = useQuery({
    queryKey: ['services', 'admin', { q, active, page }],
    queryFn: () => servicesApi.list({ q, is_active: active === '' ? undefined : active === 'true', page, size: 10, sort: 'name' }),
    placeholderData: keepPreviousData,
  })
  const categories = useQuery({ queryKey: ['service-categories', 'admin'], queryFn: servicesApi.categories })
  // size=1 queries: only the totals are needed for the header figures.
  const allCount = useQuery({ queryKey: ['services', 'admin', 'count-all'], queryFn: () => servicesApi.list({ size: 1 }) })
  const activeCount = useQuery({ queryKey: ['services', 'admin', 'count-active'], queryFn: () => servicesApi.list({ is_active: true, size: 1 }) })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['services'] })

  const toggle = useMutation({
    mutationFn: (s: Service) => servicesApi.update(s.id, { is_active: !s.is_active }),
    onSuccess: (s) => {
      invalidate()
      toast(`${s.name} is now ${s.is_active ? 'active' : 'inactive'}.`)
    },
    onError: (err) => toast(getErrorMessage(err), 'error'),
  })

  const remove = useMutation({
    mutationFn: (s: Service) => servicesApi.remove(s.id),
    onSuccess: (result) => {
      invalidate()
      toast(result.message)
      setDeleting(null)
    },
  })

  const openForm = (service: Service | null) => {
    setEditing(service)
    setFormKey((k) => k + 1)
    setFormOpen(true)
  }

  return (
    <>
      <AdminHero
        title="Service"
        accent="catalog."
        description="Manage the service catalog, pricing and availability."
        actions={
          <Button variant="accent" onClick={() => openForm(null)}>
            New service
          </Button>
        }
        stats={[
          { label: 'Services', value: allCount.data?.total },
          { label: 'Active', value: activeCount.data?.total },
          { label: 'Categories', value: categories.data?.length },
        ]}
      />

      <Toolbar>
        <ChipGroup
          label="Filter by availability"
          value={active}
          onChange={(v) => {
            setActive(v)
            setPage(1)
          }}
          options={[
            { value: '' as const, label: 'All' },
            { value: 'true' as const, label: 'Active' },
            { value: 'false' as const, label: 'Inactive' },
          ]}
        />
        <SearchField
          label="Search services"
          placeholder="Search services…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
          className="w-full lg:w-80"
        />
      </Toolbar>

      {query.isPending ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState title="No services found" description={search || active ? 'Try different filters.' : 'Create your first service.'} />
      ) : (
        <>
          <Table
            rows={query.data.items}
            rowKey={(s) => s.id}
            columns={[
              {
                header: 'Service',
                cell: (s) => (
                  <div className="flex items-center gap-3">
                    <span aria-hidden className={`relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br font-serif text-2xl italic ${categoryArt(s.category)}`}>
                      {s.category.charAt(0)}
                    </span>
                    <div>
                      <p className="font-medium text-slate-900">{s.name}</p>
                      <p className="text-xs text-slate-500">{s.category}</p>
                    </div>
                  </div>
                ),
              },
              { header: 'Price', cell: (s) => <span className="font-display text-base font-semibold text-slate-900 tabular-nums">{formatPrice(s.price)}</span> },
              { header: 'Duration', cell: (s) => <span className="text-slate-500">{formatDuration(s.duration_minutes)}</span> },
              { header: 'Status', cell: (s) => <ActiveBadge active={s.is_active} /> },
              {
                header: 'Actions',
                className: 'text-right',
                cell: (s) => (
                  <div className="flex justify-end gap-1 opacity-70 transition-opacity duration-200 group-hover/row:opacity-100 focus-within:opacity-100">
                    <Button size="sm" variant="ghost" onClick={() => openForm(s)}>
                      Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => toggle.mutate(s)} disabled={toggle.isPending && toggle.variables?.id === s.id}>
                      {s.is_active ? 'Deactivate' : 'Activate'}
                    </Button>
                    <Button size="sm" variant="ghost" className="text-red-600! hover:bg-red-50 hover:text-red-700!" onClick={() => setDeleting(s)}>
                      Delete
                    </Button>
                  </div>
                ),
              },
            ]}
          />
          <Pagination page={query.data.page} pages={query.data.pages} total={query.data.total} onChange={setPage} />
        </>
      )}

      <ServiceFormModal key={formKey} open={formOpen} service={editing} categories={categories.data ?? []} onClose={() => setFormOpen(false)} />

      <ConfirmDialog
        open={!!deleting}
        title="Delete service?"
        message={
          <>
            <strong>{deleting?.name}</strong> will be deleted. If it already has bookings it will be deactivated instead, so booking history is preserved.
          </>
        }
        confirmLabel="Delete"
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
        onClose={() => {
          remove.reset()
          setDeleting(null)
        }}
      >
        {remove.isError && <Alert>{getErrorMessage(remove.error)}</Alert>}
      </ConfirmDialog>
    </>
  )
}
