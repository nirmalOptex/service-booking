import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { adminApi } from '@/api/endpoints'
import { ActiveBadge, Avatar, ChipGroup, EmptyState, ErrorState, ListSkeleton, Pagination, SearchField, Table, Toolbar } from '@/components/ui'
import { AdminHero } from '@/components/layout/AdminHero'
import { formatDate } from '@/lib/format'
import { useDebouncedValue } from '@/lib/useDebounce'

export function AdminUsersPage() {
  const [search, setSearch] = useState('')
  const q = useDebouncedValue(search)
  const [role, setRole] = useState('')
  const [page, setPage] = useState(1)

  const query = useQuery({
    queryKey: ['admin-users', { q, role, page }],
    queryFn: () => adminApi.users({ q, role, page, size: 10 }),
    placeholderData: keepPreviousData,
  })
  const customers = useQuery({ queryKey: ['admin-users', 'count', 'CUSTOMER'], queryFn: () => adminApi.users({ role: 'CUSTOMER', size: 1 }) })
  const admins = useQuery({ queryKey: ['admin-users', 'count', 'ADMIN'], queryFn: () => adminApi.users({ role: 'ADMIN', size: 1 }) })
  const total = customers.data && admins.data ? customers.data.total + admins.data.total : undefined

  return (
    <>
      <AdminHero
        title="People"
        accent="& access."
        description="Every registered account, its role and whether it can sign in."
        stats={[
          { label: 'Accounts', value: total },
          { label: 'Customers', value: customers.data?.total },
          { label: 'Admins', value: admins.data?.total },
        ]}
      />
      <Toolbar>
        <ChipGroup
          label="Filter by role"
          value={role}
          onChange={(v) => {
            setRole(v)
            setPage(1)
          }}
          options={[
            { value: '', label: 'Everyone' },
            { value: 'CUSTOMER', label: 'Customers' },
            { value: 'ADMIN', label: 'Admins' },
          ]}
        />
        <SearchField
          label="Search users"
          placeholder="Search by name or email…"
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
        <EmptyState title="No users found" />
      ) : (
        <>
          <Table
            rows={query.data.items}
            rowKey={(u) => u.id}
            columns={[
              {
                header: 'Name',
                cell: (u) => (
                  <span className="flex items-center gap-3">
                    <Avatar name={u.full_name} />
                    <span className="font-medium text-slate-900">{u.full_name}</span>
                  </span>
                ),
              },
              { header: 'Email', cell: (u) => <span className="text-slate-500">{u.email}</span> },
              {
                header: 'Role',
                cell: (u) =>
                  u.role === 'ADMIN' ? (
                    <span className="rounded-full bg-ink px-2.5 py-1 text-xs font-medium text-volt">Admin</span>
                  ) : (
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">Customer</span>
                  ),
              },
              { header: 'Status', cell: (u) => <ActiveBadge active={u.is_active} /> },
              { header: 'Joined', cell: (u) => <span className="text-slate-500">{formatDate(u.created_at)}</span> },
            ]}
          />
          <Pagination page={query.data.page} pages={query.data.pages} total={query.data.total} onChange={setPage} />
        </>
      )}
    </>
  )
}
