import clsx from 'clsx'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthContext'

interface NavItem {
  to: string
  label: string
  end?: boolean
}

const customerLinks: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/services', label: 'Services' },
  { to: '/bookings', label: 'My bookings' },
]

const adminLinks: NavItem[] = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/bookings', label: 'Bookings' },
  { to: '/admin/services', label: 'Services' },
  { to: '/admin/users', label: 'Users' },
]

const guestLinks: NavItem[] = [{ to: '/services', label: 'Services' }]

export function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const { pathname } = useLocation()

  // New page starts at the top without animating the jump (html has smooth scrolling).
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  const links = !user ? guestLinks : user.role === 'ADMIN' ? adminLinks : customerLinks

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const navClass = ({ isActive }: { isActive: boolean }) =>
    clsx(
      'rounded-full px-4 py-2 text-sm font-medium transition-colors duration-300 ease-(--ease-out-expo)',
      isActive ? 'bg-ink text-white' : 'text-slate-600 hover:bg-ink/5 hover:text-ink',
    )

  return (
    <div className="flex min-h-screen flex-col">
      <header
        className={clsx(
          'sticky top-0 z-30 border-b bg-paper/80 backdrop-blur-md transition-[border-color,box-shadow] duration-300',
          scrolled ? 'border-slate-200 shadow-[0_6px_24px_-16px_rgb(15_23_42/0.25)]' : 'border-transparent',
        )}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Link to="/" className="group flex items-center gap-2 font-semibold tracking-tight text-slate-900">
            <span className="relative flex size-9 items-center justify-center rounded-full bg-ink font-serif text-xl text-volt italic transition-transform duration-500 ease-(--ease-out-expo) group-hover:rotate-[-14deg]">
              S
            </span>
            <span className="font-display text-lg tracking-[-0.03em]">ServiceHub</span>
            {user?.role === 'ADMIN' && <span className="rounded-full bg-volt px-2 py-0.5 text-[10px] font-semibold text-ink uppercase">Admin</span>}
          </Link>

          <nav className="hidden flex-1 items-center gap-1 md:flex">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={navClass}>
                {l.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto hidden items-center gap-3 md:flex">
            {user ? (
              <>
                <span className="text-sm text-slate-600">{user.full_name}</span>
                <Button variant="secondary" size="sm" onClick={handleLogout}>
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Link to="/login" className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900">
                  Sign in
                </Link>
                <Link to="/register">
                  <Button size="sm">Create account</Button>
                </Link>
              </>
            )}
          </div>

          <button
            className="ml-auto rounded-md p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
          >
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2}>
              <path
                className="transition-all duration-300"
                d={menuOpen ? 'M6 6l12 12M18 6L6 18' : 'M4 6h16M4 12h16M4 18h16'}
              />
            </svg>
          </button>
        </div>

        {/* Height animates via grid rows 0fr -> 1fr; `inert` keeps the closed menu out of tab order. */}
        <div
          className={clsx(
            'grid transition-[grid-template-rows,opacity] duration-300 ease-(--ease-out-expo) md:hidden',
            menuOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
          )}
          inert={!menuOpen}
        >
          <div className="overflow-hidden">
            <nav
              className="flex flex-col gap-1 border-t border-slate-200 px-4 py-3"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest('a, button')) {
                  setMenuOpen(false)
                  ;(document.activeElement as HTMLElement | null)?.blur()
                }
              }}
            >
              {links.map((l) => (
                <NavLink key={l.to} to={l.to} end={l.end} className={navClass}>
                  {l.label}
                </NavLink>
              ))}
              {user ? (
                <button onClick={handleLogout} className="rounded-full px-4 py-2 text-left text-sm font-medium text-slate-600 hover:bg-ink/5">
                  Sign out ({user.email})
                </button>
              ) : (
                <>
                  <NavLink to="/login" className={navClass}>Sign in</NavLink>
                  <NavLink to="/register" className={navClass}>Create account</NavLink>
                </>
              )}
            </nav>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {/* Keyed by path so every route change replays the enter animation. */}
        <div key={pathname} className="animate-page-in">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
