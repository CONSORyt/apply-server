import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { normalizeError } from '@/lib/errors';
import { formatDateTime } from '@/lib/utils';
import { usePageMeta } from '@/lib/seo';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { Spinner } from '@/components/ui/Spinner';

interface LoginLocationState {
  passwordChanged?: boolean;
}

export function AdminLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAdmin, loading, login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    (location.state as LoginLocationState | null)?.passwordChanged
      ? 'Пароль изменён. Все сессии завершены — войдите с новым паролем.'
      : null,
  );

  usePageMeta({
    title: 'Вход для администрации — Golden Craft Season 3',
    description: 'Защищённый вход в панель управления заявками Golden Craft Season 3.',
    path: '/admin/login',
    noindex: true,
  });

  useEffect(() => {
    if (!loading && isAdmin) navigate('/admin', { replace: true });
  }, [isAdmin, loading, navigate]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      await login(email.trim(), password);
      setPassword('');
      navigate('/admin', { replace: true });
    } catch (loginError) {
      const normalized = normalizeError(loginError);
      let message = normalized.message;
      if (normalized.code === 'TOO_MANY_ATTEMPTS' && normalized.details) {
        const retryAt =
          typeof normalized.details.retryAfter === 'string'
            ? normalized.details.retryAfter
            : null;
        if (retryAt) {
          const formatted = formatDateTime(retryAt);
          if (formatted !== '—') message = `${message} Повторите попытку после ${formatted}.`;
        }
      }
      setError(message);
      setPassword('');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink px-4 py-10">
      <div
        className="pointer-events-none absolute left-1/2 top-0 h-[560px] w-[820px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,201,40,0.1),transparent_65%)] blur-2xl"
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute inset-0 grid-bg opacity-40" aria-hidden="true" />
      <div className="noise-overlay" aria-hidden="true" />

      <div className="relative w-full max-w-[420px]">
        <div className="flex justify-center">
          <Logo />
        </div>

        <div className="mt-8 overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0a0a0a]/95 shadow-card backdrop-blur-xl">
          <div className="border-b border-white/[0.07] px-6 py-6 sm:px-7">
            <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-gold">
              <LockKeyhole className="h-3.5 w-3.5" />
              Restricted access
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.03em] text-white">
              Вход для администрации
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-neutral-500">
              Панель доступна только единственной учётной записи администратора Golden Craft.
            </p>
          </div>

          <div className="px-6 py-6 sm:px-7">
            {notice ? (
              <div
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-3.5 text-xs leading-relaxed text-emerald-200"
                role="status"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <p>{notice}</p>
              </div>
            ) : null}

            {error ? (
              <div
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-500/25 bg-red-500/[0.06] p-3.5 text-xs leading-relaxed text-red-200"
                role="alert"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>{error}</p>
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label className="label" htmlFor="admin-email">
                  Email <span className="text-gold">*</span>
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-600" />
                  <input
                    id="admin-email"
                    type="email"
                    className="input pl-10"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="admin@example.com"
                    autoComplete="username"
                    required
                    spellCheck={false}
                    autoCapitalize="none"
                    disabled={submitting}
                  />
                </div>
              </div>

              <div>
                <label className="label" htmlFor="admin-password">
                  Пароль <span className="text-gold">*</span>
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-600" />
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    className="input px-10"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="••••••••••"
                    autoComplete="current-password"
                    required
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-600 transition hover:text-neutral-300"
                    aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full"
                size="lg"
                loading={submitting}
                leftIcon={!submitting ? <ShieldCheck className="h-4 w-4" /> : undefined}
              >
                {submitting ? 'Проверяем…' : 'Войти'}
              </Button>
            </form>

            <p className="mt-5 text-center text-[10px] leading-relaxed text-neutral-600">
              Пароль проверяется на сервере и не хранится в открытом виде. После 5 неудачных
              попыток вход временно блокируется на 15 минут.
            </p>
          </div>
        </div>

        <div className="mt-6 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-bold text-neutral-500 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Вернуться на сайт
          </Link>
        </div>
      </div>
    </div>
  );
}
