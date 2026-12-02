import { api } from './client'
import type {
  AdminBooking,
  Booking,
  BookingDetail,
  BookingStats,
  BookingStatus,
  Page,
  Service,
  TokenResponse,
  User,
} from './types'

type Params = Record<string, string | number | boolean | undefined | null>

/** Drop empty values so they don't end up in the query string. */
function clean(params: Params): Params {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null))
}

export const authApi = {
  login: (body: { email: string; password: string }) =>
    api.post<TokenResponse>('/auth/login', body).then((r) => r.data),
  register: (body: { email: string; full_name: string; password: string }) =>
    api.post<TokenResponse>('/auth/register', body).then((r) => r.data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get<User>('/auth/me').then((r) => r.data),
}

export interface ServiceQuery {
  q?: string
  category?: string
  min_price?: string
  max_price?: string
  is_active?: boolean
  sort?: string
  page?: number
  size?: number
}

export type ServiceInput = Pick<Service, 'name' | 'description' | 'category' | 'price' | 'duration_minutes' | 'is_active'>

export const servicesApi = {
  list: (query: ServiceQuery) =>
    api.get<Page<Service>>('/services', { params: clean({ ...query }) }).then((r) => r.data),
  categories: () => api.get<string[]>('/services/categories').then((r) => r.data),
  get: (id: number) => api.get<Service>(`/services/${id}`).then((r) => r.data),
  create: (body: ServiceInput) => api.post<Service>('/services', body).then((r) => r.data),
  update: (id: number, body: Partial<ServiceInput>) =>
    api.patch<Service>(`/services/${id}`, body).then((r) => r.data),
  remove: (id: number) =>
    api
      .delete<{ deleted: boolean; deactivated: boolean; message: string }>(`/services/${id}`)
      .then((r) => r.data),
}

export interface BookingInput {
  service_id: number
  scheduled_at: string
  contact_phone: string
  address: string
  notes?: string
}

export interface BookingQuery {
  status?: BookingStatus | ''
  date_from?: string
  date_to?: string
  sort?: string
  page?: number
  size?: number
}

export const bookingsApi = {
  create: (body: BookingInput) => api.post<Booking>('/bookings', body).then((r) => r.data),
  mine: (query: BookingQuery) =>
    api.get<Page<Booking>>('/bookings', { params: clean({ ...query }) }).then((r) => r.data),
  get: (id: number) => api.get<Booking>(`/bookings/${id}`).then((r) => r.data),
  cancel: (id: number, reason?: string) =>
    api.post<Booking>(`/bookings/${id}/cancel`, { reason: reason || null }).then((r) => r.data),
}

export const adminApi = {
  bookings: (query: BookingQuery) =>
    api.get<Page<AdminBooking>>('/admin/bookings', { params: clean({ ...query }) }).then((r) => r.data),
  booking: (id: number) => api.get<BookingDetail>(`/admin/bookings/${id}`).then((r) => r.data),
  updateStatus: (id: number, status: BookingStatus, note?: string) =>
    api
      .patch<BookingDetail>(`/admin/bookings/${id}/status`, { status, note: note || null })
      .then((r) => r.data),
  stats: () => api.get<BookingStats>('/admin/stats').then((r) => r.data),
  users: (query: { q?: string; role?: string; page?: number; size?: number }) =>
    api.get<Page<User>>('/users', { params: clean({ ...query }) }).then((r) => r.data),
}
