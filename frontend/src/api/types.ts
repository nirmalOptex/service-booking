export type Role = 'CUSTOMER' | 'ADMIN'

export const BOOKING_STATUSES = ['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const
export type BookingStatus = (typeof BOOKING_STATUSES)[number]

export interface User {
  id: number
  email: string
  full_name: string
  role: Role
  is_active: boolean
  created_at: string
}

export interface UserSummary {
  id: number
  email: string
  full_name: string
}

export interface TokenResponse {
  access_token: string
  token_type: string
  expires_in: number
  user: User
}

export interface Service {
  id: number
  name: string
  description: string
  category: string
  /** Decimal serialized as a string, e.g. "49.00" */
  price: string
  duration_minutes: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ServiceSummary {
  id: number
  name: string
  category: string
  duration_minutes: number
}

export interface Booking {
  id: number
  status: BookingStatus
  scheduled_at: string
  price_snapshot: string
  contact_phone: string
  address: string
  notes: string | null
  cancelled_at: string | null
  cancellation_reason: string | null
  created_at: string
  updated_at: string
  service: ServiceSummary
  allowed_transitions: BookingStatus[]
  can_cancel: boolean
}

export interface AdminBooking extends Booking {
  user: UserSummary
}

export interface BookingHistoryEntry {
  id: number
  from_status: BookingStatus | null
  to_status: BookingStatus
  note: string | null
  changed_by: UserSummary | null
  created_at: string
}

export interface BookingDetail extends AdminBooking {
  status_history: BookingHistoryEntry[]
}

export interface BookingStats {
  total: number
  by_status: Record<BookingStatus, number>
  upcoming: number
  revenue_completed: string
  total_customers: number
  active_services: number
}

export interface Page<T> {
  items: T[]
  total: number
  page: number
  size: number
  pages: number
}

export interface ApiErrorBody {
  error: { code: string; message: string; details: unknown }
}
