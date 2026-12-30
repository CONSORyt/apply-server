import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AdminProfile } from '@/types';
import {
  changeAdminPassword,
  fetchAdminSession,
  loginAdmin,
  logoutAdmin,
  setUnauthorizedHandler,
  type ChangePasswordResult,
} from '@/lib/api';
import { messageFromError } from '@/lib/errors';

interface AuthContextValue {
  admin: AdminProfile | null;
  loading: boolean;
  isAdmin: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<AdminProfile>;
  logout: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<ChangePasswordResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Состояние входа хранится только на сервере (HttpOnly cookie).
 * Клиент не читает cookie и не доверяет localStorage: при загрузке
 * страницы он спрашивает /auth/session, а сервер проверяет сессию
 * при каждом запросе к /admin/*.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    setUnauthorizedHandler(() => {
      if (cancelled) return;
      setAdmin(null);
    });

    void (async () => {
      try {
        const session = await fetchAdminSession();
        if (cancelled) return;
        setAdmin(session.authenticated && session.admin ? session.admin : null);
        setError(null);
      } catch (sessionError) {
        if (cancelled) return;
        setAdmin(null);
        setError(messageFromError(sessionError));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      setUnauthorizedHandler(null);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await loginAdmin(email, password);
    setAdmin(result.admin);
    setError(null);
    return result.admin;
  }, []);

  const logout = useCallback(async () => {
    await logoutAdmin();
    setAdmin(null);
    setError(null);
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    try {
      const result = await changeAdminPassword(currentPassword, newPassword);
      // Сервер отозвал все сессии и очистил cookie — локальное состояние тоже сбрасываем.
      setAdmin(null);
      setError(null);
      return result;
    } catch (changeError) {
      // Сессия могла истечь или быть отозвана (401) — тогда сбрасываем вход.
      const code = (changeError as { code?: string } | null)?.code;
      if (code === 'UNAUTHENTICATED') setAdmin(null);
      throw changeError;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      admin,
      loading,
      isAdmin: Boolean(admin),
      error,
      login,
      logout,
      changePassword,
    }),
    [admin, loading, error, login, logout, changePassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
