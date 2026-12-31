import { Navigate, useSearchParams } from 'react-router-dom';

/** Giữ tương thích đường dẫn cũ /login, /register bằng cách chuyển thẳng về khung đăng nhập trên Trang chủ. */
export function LegacyAuthRedirect({ mode }: { mode: 'login' | 'register' }) {
  const [searchParams] = useSearchParams();
  const next = new URLSearchParams(searchParams);
  next.set('auth', mode);
  return <Navigate to={`/?${next.toString()}`} replace />;
}
