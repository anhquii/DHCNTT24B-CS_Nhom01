import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './useAuth';
import { Loading } from '../shared/Feedback';
import { routes } from '../app/routes';

function buildHomeAuthPath(target: string, sessionExpired: boolean): string {
  const params = new URLSearchParams();
  params.set('auth', 'login');
  if (target && target !== '/') params.set('redirect', target);
  if (sessionExpired) params.set('expired', '1');
  return `/?${params.toString()}`;
}

/**
 * Bảo vệ các màn hình dành cho Khách hàng (CUSTOMER):
 * - Chưa đăng nhập → về Trang chủ mở khung đăng nhập kèm ?redirect=... rồi quay lại màn đó.
 * - Sai vai trò (OWNER) → chuyển về màn Tổng quan của OWNER (/owner).
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading, sessionExpired } = useAuth();
  const location = useLocation();

  if (loading) return <Loading />;
  if (!user) {
    const target = location.pathname + location.search;
    return <Navigate to={buildHomeAuthPath(target, sessionExpired)} replace />;
  }
  if (user.role !== 'CUSTOMER') {
    return <Navigate to={routes.ownerOverview} replace />;
  }
  return <>{children}</>;
}

/**
 * Bảo vệ các màn hình quản trị dành riêng cho Chủ sân (OWNER):
 * - Chưa đăng nhập → về Trang chủ mở khung đăng nhập kèm ?redirect=... rồi quay lại màn đó.
 * - Sai vai trò (CUSTOMER) → chuyển về Trang chủ (/).
 */
export function RequireOwner({ children }: { children: ReactNode }) {
  const { user, loading, sessionExpired } = useAuth();
  const location = useLocation();

  if (loading) return <Loading />;
  if (!user) {
    const target = location.pathname + location.search;
    return <Navigate to={buildHomeAuthPath(target, sessionExpired)} replace />;
  }
  if (user.role !== 'OWNER') {
    return <Navigate to={routes.home} replace />;
  }
  return <>{children}</>;
}
