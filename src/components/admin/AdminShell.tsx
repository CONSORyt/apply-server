import { useState } from 'react';
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import {
  ExternalLink,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ADMIN_ROLE_LABELS } from '@shared/admin';
import { Logo } from '@/components/ui/Logo';
import { RoleBadge } from '@/components/ui/Badge';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { cn, getInitials } from '@/lib/utils';

const NAV_ITEMS = [
  { to: '/admin', label: 'Заявки', icon: LayoutDashboard, end: true },
  { to: '/admin/security', label: 'Безопасность', icon: KeyRound, end: false },
];

export function AdminShell() {
  const { admin, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logout();
      toast.info('Вы вышли из админ-панели');
      navigate('/admin/login', { replace: true });
    } catch {
      toast.error('Не удалось выйти', 'Проверьте соединение и попробуйте снова.');
    } finally {
      setSigningOut(false);
    }
  }

  const navLinks = NAV_ITEMS.map((item) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        onClick={() => setMobileOpen(false)}
        className={({ isActive }) =>
          cn(
            'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-bold transition',
            isActive
              ? 'bg-gold/10 text-gold ring-1 ring-inset ring-gold/20'
              : 'text-neutral-500 hover:bg-white/[0.04] hover:text-white',
          )
        }
      >
        <Icon className="h-4 w-4" />
        {item.label}
      </NavLink>
    );
  });

  return (
    <div className="min-h-screen bg-[#050505]">
      <div className="lg:grid lg:grid-cols-[248px_1fr]">
        <aside className="hidden border-r border-white/[0.07] bg-[#080808] lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
          <div className="px-5 py-6">
            <Logo />
          </div>

          <div className="mx-4 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
            <p className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-neutral-600">
              Режим
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-[11px] font-bold text-neutral-300">
              <ShieldCheck className="h-3.5 w-3.5 text-gold" />
              Защищённая сессия
            </p>
          </div>

          <nav className="mt-5 flex flex-col gap-1 px-3" aria-label="Навигация админ-панели">
            {navLinks}
          </nav>

          <div className="mt-auto p-4">
            <Link
              to="/"
              className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[11px] font-bold text-neutral-500 transition hover:bg-white/[0.04] hover:text-white"
            >
              <ExternalLink className="h-4 w-4" />
              Открыть сайт
            </Link>

            <div className="mt-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold/15 text-[10px] font-extrabold text-gold">
                  {getInitials(admin?.displayName ?? 'Admin')}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white">
                    {admin?.displayName ?? 'Администратор'}
                  </p>
                  <p className="truncate text-[10px] text-neutral-600">{admin?.email ?? '—'}</p>
                </div>
              </div>
              <div className="mt-2.5 flex items-center justify-between">
                {admin ? <RoleBadge role={admin.role} /> : null}
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="rounded-lg p-1.5 text-neutral-500 transition hover:bg-white/5 hover:text-red-300 disabled:opacity-50"
                  aria-label="Выйти из аккаунта"
                  title="Выйти"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#080808]/95 backdrop-blur-xl">
            <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
              <div className="flex items-center gap-3 lg:hidden">
                <Logo compact />
                <span className="font-display text-xs font-extrabold tracking-[0.12em] text-white">
                  ADMIN
                </span>
              </div>

              <div className="hidden items-center gap-2 lg:flex">
                {admin ? <RoleBadge role={admin.role} /> : null}
                <span className="text-[11px] font-bold text-neutral-500">
                  {ADMIN_ROLE_LABELS[admin?.role ?? 'owner']} · {admin?.displayName ?? '—'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  to="/"
                  className="hidden items-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-bold text-neutral-500 transition hover:text-white sm:inline-flex"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Сайт
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] font-bold text-neutral-300 transition hover:border-red-500/30 hover:text-red-300 disabled:opacity-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {signingOut ? 'Выходим…' : 'Выйти'}
                </button>
                <button
                  type="button"
                  onClick={() => setMobileOpen((value) => !value)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-white lg:hidden"
                  aria-expanded={mobileOpen}
                  aria-label={mobileOpen ? 'Закрыть меню' : 'Открыть меню'}
                >
                  {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mobileOpen ? (
              <nav
                className="flex flex-col gap-1 border-t border-white/[0.06] p-3 lg:hidden"
                aria-label="Мобильная навигация админ-панели"
              >
                {navLinks}
              </nav>
            ) : null}
          </header>

          <main className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
