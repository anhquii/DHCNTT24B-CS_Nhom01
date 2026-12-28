import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi } from '../features/uc-01-02-dang-nhap/authApi';
import { refreshSession, setUnauthorizedHandler, tokenStore } from '../lib/client';
import { fetchCurrentUser } from '../lib/mappers';
import type { AuthResponse, UserDto } from '../lib/types';

interface AuthState {
  user: UserDto | null;
  loading: boolean;
  signIn: (res: AuthResponse) => void;
  signOut: () => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const clearSession = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  const signOut = useCallback(() => {
    // Thu hồi refresh token trên máy chủ (FR-015) rồi xóa token trong RAM
    void authApi.logout().catch(() => {});
    clearSession();
  }, [clearSession]);

  const refresh = useCallback(async () => {
    try {
      // Khi tải lại trang, access token trong RAM đã mất → gọi /api/auth/refresh bằng cookie HttpOnly
      if (!tokenStore.get()) {
        const ok = await refreshSession();
        if (!ok) {
          clearSession();
          return;
        }
      }
      setUser(await fetchCurrentUser());
    } catch {
      clearSession();
    }
  }, [clearSession]);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    refresh().finally(() => setLoading(false));
    return () => setUnauthorizedHandler(null);
  }, [refresh, clearSession]);

  const signIn = useCallback((res: AuthResponse) => {
    tokenStore.set(res.accessToken);
    setUser(res.user);
  }, []);

  const value = useMemo(() => ({ user, loading, signIn, signOut, refresh }), [user, loading, signIn, signOut, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được dùng bên trong AuthProvider');
  return ctx;
}
