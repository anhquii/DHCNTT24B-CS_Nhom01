import { createContext, useContext } from 'react'
import type { AuthResponse, AuthUser } from './types'

export interface AuthState {
  user: AuthUser | null
  loading: boolean
  signIn: (res: AuthResponse) => void
  signOut: () => Promise<void>
  refresh: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth phải được dùng bên trong AuthProvider')
  }
  return ctx
}
