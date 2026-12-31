import { createContext, useContext } from 'react';
import type { AuthResponse, UserDto } from '../lib/types';

export type AuthModalMode = 'login' | 'register';

export interface AuthModalState {
  open: boolean;
  mode: AuthModalMode;
  redirectTo?: string | null;
  expired?: boolean;
}

export interface AuthState {
  user: UserDto | null;
  loading: boolean;
  sessionExpired: boolean;
  clearSessionExpired: () => void;
  authModal: AuthModalState;
  openAuthModal: (mode?: AuthModalMode, options?: { redirectTo?: string | null; expired?: boolean }) => void;
  closeAuthModal: () => void;
  signIn: (res: AuthResponse) => void;
  signOut: () => void;
  refresh: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được dùng bên trong AuthProvider');
  return ctx;
}
