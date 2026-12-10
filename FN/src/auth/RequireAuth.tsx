import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { Loading } from '../components/Feedback';

/** Chặn khách chưa đăng nhập → chuyển về trang chủ (phần đăng nhập/đăng ký cũ đã bị loại bỏ). */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/" replace />;
  if (user.role !== 'CUSTOMER')
    return <div className="card"><h2>Không có quyền</h2><p>Chức năng này chỉ dành cho tài khoản Khách hàng.</p></div>;
  return <>{children}</>;
}
