import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { adminApi } from '@/api/endpoints'
import { ActiveBadge, EmptyState, ErrorState, Input, PageHeader, PageLoader, Pagination, Select, Table } from '@/components/ui'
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

  return (
    <>
      <PageHeader title="Users" description="All registered accounts." />
      <div className="mb-4 flex flex-wrap gap-3">
        <Input
          aria-label="Search users"
          placeholder="Search by name or email…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
          wrapperClassName="w-full sm:w-72"
        />
        <Select
          aria-label="Role"
          value={role}
          onChange={(e) => {
            setRole(e.target.value)
            setPage(1)
          }}
          wrapperClassName="w-40"
        >
          <option value="">All roles</option>
          <option value="CUSTOMER">Customers</option>
          <option value="ADMIN">Admins</option>
        </Select>
      </div>
      {query.isPending ? (
        <PageLoader />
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
              { header: 'Name', cell: (u) => <span className="font-medium text-slate-900">{u.full_name}</span> },
              { header: 'Email', cell: (u) => u.email },
              { header: 'Role', cell: (u) => (u.role === 'ADMIN' ? 'Admin' : 'Customer') },
              { header: 'Status', cell: (u) => <ActiveBadge active={u.is_active} /> },
              { header: 'Joined', cell: (u) => formatDate(u.created_at) },
            ]}
          />
          <Pagination page={query.data.page} pages={query.data.pages} total={query.data.total} onChange={setPage} />
        </>
      )}
    </>
  )
}
