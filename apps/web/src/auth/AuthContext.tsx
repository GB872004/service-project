import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { api, tokens } from '../api/client';

export type Role = 'admin' | 'client' | 'freelancer';
export interface User { userId: string; role: Role }

interface AuthValue {
  user: User | null;
  /** Call after a successful login/signup with the tokens auth-service returned. */
  login: (accessToken: string, refreshToken?: string) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/** Reads { sub, role } from the JWT. Display only: the gateway does the real verification. */
function userFromToken(token: string | null): User | null {
  if (!token) return null;
  try {
    const p = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return { userId: p.sub, role: p.role };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => userFromToken(tokens.access()));

  const login = useCallback((accessToken: string, refreshToken?: string) => {
    tokens.set(accessToken, refreshToken);
    setUser(userFromToken(accessToken));
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = tokens.refresh();
    if (refreshToken) await api('/auth/logout', { method: 'POST', body: { refreshToken } }).catch(() => {});
    tokens.clear();
    setUser(null);
  }, []);

  // The API client fires this when a refresh fails (session over).
  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener('auth:logout', onLogout);
    return () => window.removeEventListener('auth:logout', onLogout);
  }, []);

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
