import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Layout } from '@/components/layout/Layout';
import { ScrollManager } from '@/components/layout/ScrollManager';
import { PageLoader } from '@/components/ui/Spinner';
import { HomePage } from '@/pages/HomePage';
import { ApplyPage } from '@/pages/ApplyPage';
import { PrivacyPage } from '@/pages/PrivacyPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AdminLoginPage } from '@/pages/admin/AdminLoginPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminSecurityPage } from '@/pages/admin/AdminSecurityPage';
import { AdminShell } from '@/components/admin/AdminShell';

/**
 * Доступ к админ-панели определяется только серверной сессией:
 * AuthProvider спрашивает /api/auth/session, а сервер проверяет
 * HttpOnly-cookie на каждом запросе /api/admin/*. Клиентская проверка
 * здесь нужна лишь для навигации — без сессии API всё равно вернёт 401.
 */
function RequireAdmin({ children }: { children: ReactNode }) {
  const { isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink">
        <PageLoader label="Проверяем сессию" />
      </div>
    );
  }

  if (!isAdmin) return <Navigate to="/admin/login" replace />;

  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollManager />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="apply" element={<ApplyPage />} />
          <Route path="privacy" element={<PrivacyPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route
          path="/admin"
          element={
            <RequireAdmin>
              <AdminShell />
            </RequireAdmin>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="security" element={<AdminSecurityPage />} />
          <Route path="team" element={<Navigate to="/admin/security" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
