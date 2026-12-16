import { apiFetch, setAccessToken } from '../../lib/apiClient'
import type { AuthResponse, AuthUser, LoginRequest, RegisterRequest } from './types'

export const authApi = {
  async login(body: LoginRequest): Promise<AuthResponse> {
    const res = await apiFetch<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    })
    setAccessToken(res.accessToken)
    return res
  },

  async register(body: RegisterRequest): Promise<AuthResponse> {
    const res = await apiFetch<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    })
    setAccessToken(res.accessToken)
    return res
  },

  me(): Promise<AuthUser> {
    return apiFetch<AuthUser>('/api/auth/me')
  },

  async logout(): Promise<void> {
    try {
      await apiFetch<void>('/api/auth/logout', { method: 'POST' })
    } finally {
      setAccessToken(null)
    }
  },
}
