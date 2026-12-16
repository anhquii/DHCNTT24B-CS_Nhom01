import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { routes } from '../../app/routes'
import { useAuth } from './authContext'

function AuthLoading() {
  return (
    <div style={{ padding: 'var(--space-6)', color: 'var(--color-text-muted)' }} role="status">
      Đang kiểm tra phiên đăng nhập...
    </div>
  )
}

/**
 * Chặn các màn dành cho Khách hàng (CUSTOMER):
 * - Chưa đăng nhập → chuyển sang /login?redirect=... rồi quay lại.
 * - Sai vai trò (OWNER) → chuyển về màn mặc định của OWNER.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <AuthLoading />
  if (!user) {
    const redirect = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`${routes.login}?redirect=${redirect}`} replace />
  }
  if (user.role !== 'CUSTOMER') {
    return <Navigate to={routes.ownerSchedule} replace />
  }
  return <>{children}</>
}

/**
 * Chặn các màn quản trị dành riêng cho Chủ sân (OWNER):
 * - Chưa đăng nhập → chuyển sang /login?redirect=... rồi quay lại.
 * - Sai vai trò (CUSTOMER) → chuyển về màn mặc định của CUSTOMER.
 */
export function RequireOwner({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <AuthLoading />
  if (!user) {
    const redirect = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`${routes.login}?redirect=${redirect}`} replace />
  }
  if (user.role !== 'OWNER') {
    return <Navigate to={routes.courtSchedule} replace />
  }
  return <>{children}</>
}
