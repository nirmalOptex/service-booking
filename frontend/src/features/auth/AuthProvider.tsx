import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { refreshSession, setAccessToken, setSessionExpiredHandler } from '@/api/client'
import { authApi } from '@/api/endpoints'
import type { TokenResponse, User } from '@/api/types'
import { AuthContext, type AuthStatus } from './AuthContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')

  const applySession = useCallback((data: TokenResponse) => {
    setAccessToken(data.access_token)
    setUser(data.user)
    setStatus('authenticated')
    return data.user
  }, [])

  const clearSession = useCallback(() => {
    setAccessToken(null)
    setUser(null)
    setStatus('anonymous')
    queryClient.clear()
  }, [queryClient])

  // Restore the session on page load using the httpOnly refresh cookie.
  useEffect(() => {
    refreshSession()
      .then(applySession)
      .catch(() => setStatus('anonymous'))
  }, [applySession])

  useEffect(() => {
    setSessionExpiredHandler(clearSession)
    return () => setSessionExpiredHandler(null)
  }, [clearSession])

  const value = useMemo(
    () => ({
      user,
      status,
      login: async (email: string, password: string) => applySession(await authApi.login({ email, password })),
      register: async (data: { email: string; full_name: string; password: string }) =>
        applySession(await authApi.register(data)),
      logout: async () => {
        try {
          await authApi.logout()
        } finally {
          clearSession()
        }
      },
    }),
    [user, status, applySession, clearSession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
