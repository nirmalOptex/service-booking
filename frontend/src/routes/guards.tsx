import { Navigate, Outlet, useLocation } from 'react-router'
import type { Role } from '@/api/types'
import { PageLoader } from '@/components/ui'
import { homePathFor, useAuth } from '@/features/auth/AuthContext'

/** Renders child routes only for signed-in users with one of the given roles. */
export function RequireAuth({ roles }: { roles?: Role[] }) {
  const { user, status } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <PageLoader label="Checking your session…" />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (roles && !roles.includes(user.role)) return <Navigate to={homePathFor(user)} replace />
  return <Outlet />
}

/** Login/register pages: bounce already signed-in users to their home page. */
export function GuestOnly() {
  const { user, status } = useAuth()
  if (status === 'loading') return <PageLoader />
  if (user) return <Navigate to={homePathFor(user)} replace />
  return <Outlet />
}

export function HomeRedirect() {
  const { user, status } = useAuth()
  if (status === 'loading') return <PageLoader />
  return <Navigate to={user ? homePathFor(user) : '/services'} replace />
}
