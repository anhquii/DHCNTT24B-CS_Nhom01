import type { Role } from '../../app/routes'

export type MembershipTier = 'REGULAR' | 'PRO'

export interface AuthUser {
  id: string
  fullName: string
  phone: string
  email: string
  role: Role
  tier?: MembershipTier
  proExpiresAtUtc?: string | null
}

export interface LoginRequest {
  username: string
  password: string
}

export interface RegisterRequest {
  fullName: string
  phone: string
  email: string
  password: string
  confirmPassword: string
}

export interface AuthResponse {
  accessToken: string
  user: AuthUser
}
