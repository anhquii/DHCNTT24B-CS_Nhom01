import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi } from '../features/uc-01-02-dang-nhap/authApi';
import { refreshSession, setUnauthorizedHandler, tokenStore } from '../lib/client';
import { fetchCurrentUser } from '../lib/mappers';
import type { AuthResponse, UserDto } from '../lib/types';
import { AuthContext, type AuthModalMode, type AuthModalState } from './useAuth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);
  const [authModal, setAuthModal] = useState<AuthModalState>({
    open: false,
    mode: 'login',
    redirectTo: null,
    expired: false,
  });

  const clearSessionExpired = useCallback(() => setSessionExpired(false), []);

  const openAuthModal = useCallback(
    (mode: AuthModalMode = 'login', options?: { redirectTo?: string | null; expired?: boolean }) => {
      setAuthModal({
        open: true,
        mode,
        redirectTo: options?.redirectTo ?? null,
        expired: options?.expired ?? false,
      });
    },
    [],
  );

  const closeAuthModal = useCallback(() => {
    setAuthModal((prev) => ({ ...prev, open: false, expired: false }));
  }, []);

  const clearSession = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  const handleSessionExpired = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setSessionExpired(true);
    setAuthModal({
      open: true,
      mode: 'login',
      redirectTo: window.location.pathname + window.location.search,
      expired: true,
    });
  }, []);

  const signOut = useCallback(() => {
    // Thu hồi refresh token trên máy chủ (FR-015) rồi xóa token trong RAM
    void authApi.logout().catch(() => {});
    setSessionExpired(false);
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
    let active = true;
    setUnauthorizedHandler(handleSessionExpired);
    (async () => {
      try {
        if (!tokenStore.get()) {
          const ok = await refreshSession();
          if (!ok) {
            if (active) clearSession();
            return;
          }
        }
        const currentUser = await fetchCurrentUser();
        if (active) setUser(currentUser);
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
      setUnauthorizedHandler(null);
    };
  }, [clearSession, handleSessionExpired]);

  const signIn = useCallback((res: AuthResponse) => {
    tokenStore.set(res.accessToken);
    setSessionExpired(false);
    setUser(res.user);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      sessionExpired,
      clearSessionExpired,
      authModal,
      openAuthModal,
      closeAuthModal,
      signIn,
      signOut,
      refresh,
    }),
    [
      user,
      loading,
      sessionExpired,
      clearSessionExpired,
      authModal,
      openAuthModal,
      closeAuthModal,
      signIn,
      signOut,
      refresh,
    ],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
