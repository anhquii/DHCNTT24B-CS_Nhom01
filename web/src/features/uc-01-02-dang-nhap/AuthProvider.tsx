import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  refreshSession,
  setAccessToken,
  setSessionExpiredHandler,
} from '../../lib/apiClient'
import { authApi } from './authApi'
import { AuthContext } from './authContext'
import type { AuthResponse, AuthUser } from './types'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState<boolean>(true)

  const clearSession = useCallback(() => {
    setAccessToken(null)
    setUser(null)
  }, [])

  const signOut = useCallback(async () => {
    try {
      await authApi.logout()
    } catch {
      // Bỏ qua lỗi mạng khi đăng xuất, vẫn xóa phiên ở client
    } finally {
      clearSession()
    }
  }, [clearSession])

  const refresh = useCallback(async () => {
    try {
      const ok = await refreshSession()
      if (!ok) {
        clearSession()
        return
      }
      const me = await authApi.me()
      setUser(me)
    } catch {
      clearSession()
    }
  }, [clearSession])

  useEffect(() => {
    let active = true
    setSessionExpiredHandler(clearSession)

    const restore = async () => {
      try {
        const ok = await refreshSession()
        if (!active) return
        if (!ok) {
          setAccessToken(null)
          setUser(null)
          return
        }
        const me = await authApi.me()
        if (active) setUser(me)
      } catch {
        if (active) {
          setAccessToken(null)
          setUser(null)
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void restore()
    return () => {
      active = false
      setSessionExpiredHandler(() => {})
    }
  }, [clearSession])

  const signIn = useCallback((res: AuthResponse) => {
    setAccessToken(res.accessToken)
    setUser(res.user)
  }, [])

  const value = useMemo(
    () => ({ user, loading, signIn, signOut, refresh }),
    [user, loading, signIn, signOut, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
