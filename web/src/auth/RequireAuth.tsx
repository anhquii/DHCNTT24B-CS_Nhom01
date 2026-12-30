import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { Loading } from '../shared/Feedback';
import { routes } from '../app/routes';

function buildLoginPath(target: string, sessionExpired: boolean): string {
  const params = new URLSearchParams();
  if (target && target !== '/') params.set('redirect', target);
  if (sessionExpired) params.set('expired', '1');
  const qs = params.toString();
  return qs ? `/login?${qs}` : '/login';
}

/**
 * Yêu cầu đăng nhập cho mọi trang chính (chấp nhận cả CUSTOMER và OWNER):
 * - Chưa đăng nhập → chuyển thẳng sang /login (kèm ?redirect=... nếu khác '/').
 */
export function RequireLoggedIn({ children }: { children: ReactNode }) {
  const { user, loading, sessionExpired } = useAuth();
  const location = useLocation();

  if (loading) return <Loading />;
  if (!user) {
    const target = location.pathname + location.search;
    return <Navigate to={buildLoginPath(target, sessionExpired)} replace />;
  }
  return <>{children}</>;
}

/**
 * Bảo vệ các màn hình dành cho Khách hàng (CUSTOMER):
 * - Chưa đăng nhập → chuyển sang /login?redirect=... rồi quay lại màn đó.
 * - Sai vai trò (OWNER) → chuyển về màn Tổng quan của OWNER (/owner).
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading, sessionExpired } = useAuth();
  const location = useLocation();

  if (loading) return <Loading />;
  if (!user) {
    const target = location.pathname + location.search;
    return <Navigate to={buildLoginPath(target, sessionExpired)} replace />;
  }
  if (user.role !== 'CUSTOMER') {
    return <Navigate to={routes.ownerOverview} replace />;
  }
  return <>{children}</>;
}

/**
 * Bảo vệ các màn hình quản trị dành riêng cho Chủ sân (OWNER):
 * - Chưa đăng nhập → chuyển sang /login?redirect=... rồi quay lại màn đó.
 * - Sai vai trò (CUSTOMER) → chuyển về màn mặc định của CUSTOMER (/courts).
 */
export function RequireOwner({ children }: { children: ReactNode }) {
  const { user, loading, sessionExpired } = useAuth();
  const location = useLocation();

  if (loading) return <Loading />;
  if (!user) {
    const target = location.pathname + location.search;
    return <Navigate to={buildLoginPath(target, sessionExpired)} replace />;
  }
  if (user.role !== 'OWNER') {
    return <Navigate to={routes.courts} replace />;
  }
  return <>{children}</>;
}
