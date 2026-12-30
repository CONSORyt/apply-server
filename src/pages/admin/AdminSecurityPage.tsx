import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  Circle,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Timer,
  UserCheck,
} from 'lucide-react';
import { changePasswordSchema, passwordChecklist } from '@shared/auth';
import { usePageMeta } from '@/lib/seo';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { normalizeError } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { RoleBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

const SECURITY_FACTS = [
  {
    icon: Lock,
    title: 'Хеш пароля scrypt',
    text: 'Пароль хранится только как scrypt-хеш (N=2¹⁷, r=8, p=1) в закрытом документе Firestore. Открытый пароль никуда не записывается.',
  },
  {
    icon: UserCheck,
    title: 'Одна учётная запись',
    text: 'Сервер принимает только email администратора. Другие email получают тот же ответ «Неверный email или пароль».',
  },
  {
    icon: ShieldCheck,
    title: 'Серверная сессия',
    text: 'После входа сервер выдаёт случайный токен в cookie HttpOnly + Secure + SameSite=Lax. В базе хранится только его SHA-256.',
  },
  {
    icon: RefreshCw,
    title: 'Защита от CSRF',
    text: 'Каждый изменяющий запрос требует заголовок X-CSRF-Token, привязанный к текущей сессии. Без него сервер отвечает 403.',
  },
  {
    icon: Timer,
    title: 'Лимит попыток входа',
    text: 'Не более 5 неудачных попыток за 15 минут отдельно по IP и по email. После лимита вход блокируется (HTTP 429).',
  },
  {
    icon: KeyRound,
    title: 'Сессия 12 часов',
    text: 'Сессия живёт 12 часов и не продлевается. Смена пароля мгновенно отзывает все активные сессии.',
  },
];

export function AdminSecurityPage() {
  usePageMeta({
    title: 'Безопасность — админ-панель Golden Craft',
    description: 'Управление паролем и безопасностью единственной учётной записи администратора.',
    path: '/admin/security',
    noindex: true,
  });

  const { admin, changePassword } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checklist = useMemo(() => passwordChecklist(newPassword), [newPassword]);
  const mismatch = confirmPassword.length > 0 && confirmPassword !== newPassword;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setError(null);

    if (confirmPassword !== newPassword) {
      setError('Новый пароль и подтверждение не совпадают.');
      return;
    }

    const parsed = changePasswordSchema.safeParse({ currentPassword, newPassword });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Проверьте новый пароль.');
      return;
    }

    setSaving(true);
    try {
      await changePassword(parsed.data.currentPassword, parsed.data.newPassword);
      toast.success('Пароль изменён', 'Все сессии завершены. Войдите с новым паролем.');
      navigate('/admin/login', { replace: true, state: { passwordChanged: true } });
    } catch (changeError) {
      setError(normalizeError(changeError).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div>
        <p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-gold">
          <ShieldCheck className="h-3.5 w-3.5" />
          Аккаунт и пароль
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.035em] text-white sm:text-4xl">
          Безопасность
        </h1>
        <p className="mt-2 max-w-2xl text-xs leading-relaxed text-neutral-500">
          Доступ к панели есть только у одной учётной записи администратора. Здесь можно сменить
          пароль — остальные параметры безопасности заданы на сервере.
        </p>
      </div>

      <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px] xl:items-start">
        <div className="rounded-2xl border border-gold/15 bg-gold/[0.035] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <KeyRound className="h-4 w-4 text-gold" />
                Смена пароля
              </h2>
              <p className="mt-2 text-[11px] leading-relaxed text-neutral-500">
                Для смены нужен текущий пароль. Новый пароль сразу вступает в силу, а все активные
                сессии (включая текущую) отзываются — после сохранения потребуется войти заново.
              </p>
            </div>
            {admin ? <RoleBadge role={admin.role} /> : null}
          </div>

          {error ? (
            <div
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-500/25 bg-red-500/[0.06] p-3.5 text-xs leading-relaxed text-red-200"
              role="alert"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{error}</p>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            <div>
              <label className="label" htmlFor="current-password">
                Текущий пароль <span className="text-gold">*</span>
              </label>
              <div className="relative">
                <input
                  id="current-password"
                  type={showCurrent ? 'text' : 'password'}
                  className="input pr-10"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  placeholder="Введите текущий пароль"
                  autoComplete="current-password"
                  required
                  disabled={saving}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((value) => !value)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-600 transition hover:text-neutral-300"
                  aria-label={showCurrent ? 'Скрыть пароль' : 'Показать пароль'}
                >
                  {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="label" htmlFor="new-password">
                Новый пароль <span className="text-gold">*</span>
              </label>
              <div className="relative">
                <input
                  id="new-password"
                  type={showNew ? 'text' : 'password'}
                  className="input pr-10"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  placeholder="Придумайте новый надёжный пароль"
                  autoComplete="new-password"
                  required
                  disabled={saving}
                />
                <button
                  type="button"
                  onClick={() => setShowNew((value) => !value)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-600 transition hover:text-neutral-300"
                  aria-label={showNew ? 'Скрыть пароль' : 'Показать пароль'}
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="label" htmlFor="confirm-password">
                Повторите новый пароль <span className="text-gold">*</span>
              </label>
              <input
                id="confirm-password"
                type={showNew ? 'text' : 'password'}
                className={cn('input', mismatch && 'border-red-500/50')}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Ещё раз новый пароль"
                autoComplete="new-password"
                required
                disabled={saving}
              />
              {mismatch ? (
                <p className="mt-1.5 text-[11px] text-red-300">Пароли не совпадают.</p>
              ) : null}
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-black/20 p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-neutral-500">
                Требования к новому паролю
              </p>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {checklist.map((rule) => (
                  <li
                    key={rule.id}
                    className={cn(
                      'flex items-start gap-2 text-[11px] leading-relaxed',
                      rule.passed ? 'text-emerald-300' : 'text-neutral-500',
                    )}
                  >
                    {rule.passed ? (
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{rule.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[10px] leading-relaxed text-neutral-600">
                Пароль передаётся только по HTTPS и не сохраняется в браузере.
              </p>
              <Button
                type="submit"
                loading={saving}
                disabled={saving || !currentPassword || !newPassword || !confirmPassword}
                leftIcon={!saving ? <ShieldCheck className="h-4 w-4" /> : undefined}
              >
                {saving ? 'Сохраняем…' : 'Изменить пароль'}
              </Button>
            </div>
          </form>
        </div>

        <div className="space-y-5">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0b0b0b] p-5">
            <h2 className="text-sm font-bold text-white">Учётная запись</h2>
            <div className="mt-4 space-y-3">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                <p className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-neutral-600">
                  Email для входа
                </p>
                <p className="mt-1.5 break-all font-mono text-[13px] font-semibold text-white">
                  {admin?.email ?? '—'}
                </p>
              </div>
              <p className="text-[11px] leading-relaxed text-neutral-500">
                Добавить других администраторов или зарегистрироваться самостоятельно нельзя —
                форма регистрации отсутствует, а сервер принимает только этот email.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0b0b0b] p-5">
            <h2 className="text-sm font-bold text-white">Как устроена защита</h2>
            <ul className="mt-4 space-y-3.5">
              {SECURITY_FACTS.map((fact) => {
                const Icon = fact.icon;
                return (
                  <li key={fact.title} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-gold/20 bg-gold/[0.08] text-gold">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-neutral-200">{fact.title}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-500">
                        {fact.text}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0b0b0b] p-5">
            <h2 className="text-sm font-bold text-white">Забыли пароль?</h2>
            <p className="mt-2 text-[11px] leading-relaxed text-neutral-500">
              Восстановление по email намеренно отключено. Новый пароль задаётся владельцем сервера
              через защищённый CLI-скрипт{' '}
              <span className="font-mono text-neutral-300">npm --prefix functions run admin:set-password</span>
              : пароль вводится скрыто, хешируется и сохраняется напрямую в Firestore, а все сессии
              отзываются.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
