import axios, { AxiosError, type AxiosRequestConfig } from 'axios'
import type { ApiErrorBody, TokenResponse } from './types'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }

  /** Field-level messages from a 422 validation error, keyed by field name. */
  get fieldErrors(): Record<string, string> {
    if (!Array.isArray(this.details)) return {}
    return Object.fromEntries(
      (this.details as { field?: string; message?: string }[])
        .filter((d) => d.field && d.message)
        .map((d) => [d.field as string, d.message as string]),
    )
  }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return 'Something went wrong.'
}

function toApiError(error: AxiosError<ApiErrorBody>): ApiError {
  if (!error.response) {
    return new ApiError(0, 'network_error', 'Cannot reach the server. Check your connection.')
  }
  const body = error.response.data?.error
  return new ApiError(
    error.response.status,
    body?.code ?? 'http_error',
    body?.message ?? `Request failed (${error.response.status}).`,
    body?.details,
  )
}

// ---- Access token (kept in memory only; the refresh token lives in an httpOnly cookie) ----

let accessToken: string | null = null
let onSessionExpired: (() => void) | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

export function setSessionExpiredHandler(handler: (() => void) | null) {
  onSessionExpired = handler
}

export const api = axios.create({ baseURL: '/api/v1', withCredentials: true })

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

// Single-flight refresh: concurrent 401s (or React StrictMode double effects) share one
// refresh request, so a rotated refresh token is never presented twice.
let refreshPromise: Promise<TokenResponse> | null = null

export function refreshSession(): Promise<TokenResponse> {
  refreshPromise ??= axios
    .post<TokenResponse>('/api/v1/auth/refresh', null, { withCredentials: true })
    .then((res) => {
      setAccessToken(res.data.access_token)
      return res.data
    })
    .catch((err: AxiosError<ApiErrorBody>) => {
      setAccessToken(null)
      throw toApiError(err)
    })
    .finally(() => {
      refreshPromise = null
    })
  return refreshPromise
}

type RetriableConfig = AxiosRequestConfig & { _retried?: boolean }

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError<ApiErrorBody>) => {
    const config = error.config as RetriableConfig | undefined
    const isAuthCall = config?.url?.startsWith('/auth/')
    if (error.response?.status === 401 && config && !config._retried && !isAuthCall && accessToken) {
      config._retried = true
      try {
        await refreshSession()
        return api(config)
      } catch {
        onSessionExpired?.()
      }
    }
    throw toApiError(error)
  },
)
