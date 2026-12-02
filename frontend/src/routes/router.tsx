import { createBrowserRouter } from 'react-router'
import { AppLayout } from '@/components/layout/AppLayout'
import { BookServicePage } from '@/pages/BookServicePage'
import { CustomerDashboardPage } from '@/pages/CustomerDashboardPage'
import { LoginPage } from '@/pages/LoginPage'
import { MyBookingsPage } from '@/pages/MyBookingsPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { RegisterPage } from '@/pages/RegisterPage'
import { ServiceDetailPage } from '@/pages/ServiceDetailPage'
import { ServicesPage } from '@/pages/ServicesPage'
import { GuestOnly, HomeRedirect, RequireAuth } from './guards'

export const router = createBrowserRouter([
  {
    element: <GuestOnly />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
    ],
  },
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <HomeRedirect /> },
      // Public catalog
      { path: '/services', element: <ServicesPage /> },
      { path: '/services/:id', element: <ServiceDetailPage /> },
      {
        element: <RequireAuth roles={['CUSTOMER']} />,
        children: [
          { path: '/dashboard', element: <CustomerDashboardPage /> },
          { path: '/services/:id/book', element: <BookServicePage /> },
          { path: '/bookings', element: <MyBookingsPage /> },
        ],
      },
      {
        path: '/admin',
        element: <RequireAuth roles={['ADMIN']} />,
        children: [
          // Admin pages are code-split so customers never download them.
          { index: true, lazy: () => import('@/pages/admin/AdminDashboardPage').then((m) => ({ Component: m.AdminDashboardPage })) },
          { path: 'bookings', lazy: () => import('@/pages/admin/AdminBookingsPage').then((m) => ({ Component: m.AdminBookingsPage })) },
          { path: 'services', lazy: () => import('@/pages/admin/AdminServicesPage').then((m) => ({ Component: m.AdminServicesPage })) },
          { path: 'users', lazy: () => import('@/pages/admin/AdminUsersPage').then((m) => ({ Component: m.AdminUsersPage })) },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
