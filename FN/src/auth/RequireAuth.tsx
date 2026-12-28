import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { Loading } from '../components/Feedback';

/**
 * Yêu cầu đăng nhập cho mọi trang chính (chấp nhận cả CUSTOMER và OWNER):
 * - Chưa đăng nhập → chuyển thẳng sang /login (kèm ?redirect=... nếu khác '/').
 */
export function RequireLoggedIn({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Loading />;
  if (!user) {
    const target = location.pathname + location.search;
    if (target === '/' || target === '') {
      return <Navigate to="/login" replace />;
    }
    return <Navigate to={`/login?redirect=${encodeURIComponent(target)}`} replace />;
  }
  return <>{children}</>;
}

/**
 * Bảo vệ các màn hình dành cho Khách hàng (CUSTOMER) theo file 05 mục 7:
 * - Chưa đăng nhập → chuyển sang /login?redirect=... rồi quay lại màn đó.
 * - Sai vai trò (OWNER) → chuyển về màn mặc định của OWNER (/owner/dispatch).
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Loading />;
  if (!user) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }
  if (user.role !== 'CUSTOMER') {
    return <Navigate to="/owner/dispatch" replace />;
  }
  return <>{children}</>;
}

/**
 * Bảo vệ các màn hình quản trị dành riêng cho Chủ sân (OWNER) theo file 05 mục 7:
 * - Chưa đăng nhập → chuyển sang /login?redirect=... rồi quay lại màn đó.
 * - Sai vai trò (CUSTOMER) → chuyển về màn mặc định của CUSTOMER (/courts).
 */
export function RequireOwner({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Loading />;
  if (!user) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }
  if (user.role !== 'OWNER') {
    return <Navigate to="/courts" replace />;
  }
  return <>{children}</>;
}
