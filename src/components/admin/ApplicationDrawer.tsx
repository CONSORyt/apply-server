import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  Mail,
  MailWarning,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserX,
  X,
  XCircle,
} from 'lucide-react';
import type { ApplicationRecord } from '@/types';
import type { ApplicationStatus } from '@shared/application';
import { STATUS_DESCRIPTIONS } from '@shared/application';
import { useMailLogs } from '@/hooks/useMailLogs';
import { reviewApplication, resendNotification } from '@/lib/api';
import { normalizeError } from '@/lib/errors';
import { useToast } from '@/context/ToastContext';
import { cn, copyText, formatDateTime, formatNumber, isSafeHttpUrl, relativeTime } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { StatusBadge, MailStateBadge } from '@/components/ui/Badge';
import { ConfirmDialog, type ConfirmTone } from './ConfirmDialog';

interface ApplicationDrawerProps {
  application: ApplicationRecord | null;
  onClose: () => void;
  /** Обновляет список заявок на дашборде после решения/комментария. */
  onUpdated?: () => void | Promise<void>;
}

type ConfirmKind = 'accept' | 'reject' | 'resend';

const CONFIRM_COPY: Record<
  ConfirmKind,
  { title: string; description: string; label: string; tone: ConfirmTone }
> = {
  accept: {
    title: 'Принять заявку?',
    description:
      'Игрок получит письмо с одобрением, комментарием и приватными ссылками на Discord и Telegram. Заявка займёт одно из 30 мест.',
    label: 'Принять',
    tone: 'success',
  },
  reject: {
    title: 'Отклонить заявку?',
    description:
      'Игрок получит письмо с отказом и информацией о кулдауне повторной подачи. Убедитесь, что комментарий заполнен корректно.',
    label: 'Отклонить',
    tone: 'danger',
  },
  resend: {
    title: 'Отправить письмо повторно?',
    description:
      'Будет создана новая запись в журнале писем. Используйте повторную отправку только если предыдущее письмо не дошло.',
    label: 'Отправить',
    tone: 'primary',
  },
};

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('min-w-0 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5', className)}>
      <p className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-neutral-600">{label}</p>
      <div className="mt-1.5 text-[13px] leading-relaxed text-neutral-300">{children}</div>
    </div>
  );
}

function LongText({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
      <p className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-neutral-600">{label}</p>
      <p className="mt-2 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-neutral-300">
        {value || '—'}
      </p>
    </div>
  );
}

export function ApplicationDrawer({ application, onClose, onUpdated }: ApplicationDrawerProps) {
  const toast = useToast();
  const [comment, setComment] = useState(application?.moderatorComment ?? '');
  const [confirmKind, setConfirmKind] = useState<ConfirmKind | null>(null);
  const [saving, setSaving] = useState(false);
  const [resending, setResending] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const {
    logs,
    loading: logsLoading,
    error: logsError,
    reload: reloadLogs,
  } = useMailLogs(application?.id ?? null);

  // Письмо о решении отправляется сервером сразу после смены статуса.
  // Дополнительное обновление журнала с небольшой задержкой оставлено на
  // случай, если запись mailLogs ещё не успела стать видимой при чтении.
  const logRefreshTimers = useRef<number[]>([]);
  useEffect(
    () => () => {
      for (const timerId of logRefreshTimers.current) window.clearTimeout(timerId);
      logRefreshTimers.current = [];
    },
    [],
  );

  function scheduleLogsRefresh() {
    for (const delay of [1500, 4000]) {
      const timerId = window.setTimeout(() => {
        void reloadLogs();
      }, delay);
      logRefreshTimers.current.push(timerId);
    }
  }

  if (!application) {
    return (
      <Modal open={false} onClose={onClose} drawer>
        {null}
      </Modal>
    );
  }

  const commentChanged = comment.trim() !== application.moderatorComment.trim();
  const canSendMail = application.status === 'accepted' || application.status === 'rejected';
  const isDecided = application.status !== 'pending';
  const confirmCopy = confirmKind ? CONFIRM_COPY[confirmKind] : null;

  async function saveComment() {
    if (!application || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await reviewApplication({
        applicationId: application.id,
        moderatorComment: comment.trim(),
        expectedStatus: application.status,
      });
      await onUpdated?.();
      toast.success('Комментарий сохранён');
    } catch (error) {
      const normalized = normalizeError(error);
      setSaveError(normalized.message);
      toast.error('Не удалось сохранить комментарий', normalized.message);
    } finally {
      setSaving(false);
    }
  }

  async function applyStatus(nextStatus: ApplicationStatus) {
    if (!application) return;
    setSaving(true);
    setSaveError(null);
    try {
      const result = await reviewApplication({
        applicationId: application.id,
        status: nextStatus,
        moderatorComment: comment.trim(),
        expectedStatus: application.status,
      });
      toast.success(
        nextStatus === 'accepted' ? 'Заявка принята' : 'Заявка отклонена',
        result.statusChanged
          ? `Статус обновлён. ${application.applicationNumber}`
          : 'Статус уже был установлен.',
      );
      setConfirmKind(null);
      await onUpdated?.();
      await reloadLogs();
      scheduleLogsRefresh();
    } catch (error) {
      const normalized = normalizeError(error);
      setSaveError(normalized.message);
      toast.error('Не удалось изменить статус', normalized.message);
      setConfirmKind(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleResend() {
    if (!application || resending) return;
    setResending(true);
    try {
      await resendNotification(application.id);
      toast.success('Письмо отправлено повторно', application.email);
      setConfirmKind(null);
      await reloadLogs();
    } catch (error) {
      toast.error('Письмо не отправлено', normalizeError(error).message);
      setConfirmKind(null);
    } finally {
      setResending(false);
    }
  }

  async function handleConfirm() {
    if (!confirmKind) return;
    if (confirmKind === 'resend') {
      await handleResend();
      return;
    }
    await applyStatus(confirmKind === 'accept' ? 'accepted' : 'rejected');
  }

  async function copyDiscord() {
    if (!application) return;
    try {
      await copyText(application.discord);
      toast.success('Discord скопирован');
    } catch {
      toast.error('Не удалось скопировать');
    }
  }

  return (
    <>
      <Modal open onClose={onClose} drawer labelledBy="application-title">
        <div className="flex h-full flex-col bg-[#090909]">
          <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] px-5 py-5 sm:px-6">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-gold/80">
                  {application.applicationNumber}
                </span>
                <StatusBadge status={application.status} />
              </div>
              <h2
                id="application-title"
                className="mt-2 truncate font-mono text-2xl font-bold tracking-tight text-white"
              >
                {application.minecraftNick}
              </h2>
              <p className="mt-1 text-[11px] text-neutral-500">
                {application.age} лет · {application.timezone || 'часовой пояс не указан'} ·{' '}
                {application.weeklyHours ? `${application.weeklyHours} ч/нед` : '—'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-lg p-2 text-neutral-500 transition hover:bg-white/5 hover:text-white"
              aria-label="Закрыть карточку заявки"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-6">
            {saveError ? (
              <div
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-500/25 bg-red-500/[0.06] p-3.5 text-xs leading-relaxed text-red-200"
                role="alert"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>{saveError}</p>
              </div>
            ) : null}

            <section>
              <h3 className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-neutral-500">
                <Mail className="h-3.5 w-3.5 text-gold" />
                Контакты
              </h3>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                <Field label="Email">
                  <a
                    href={`mailto:${application.email}`}
                    className="break-all font-semibold text-gold hover:underline"
                  >
                    {application.email}
                  </a>
                </Field>
                <Field label="Discord">
                  <span className="flex items-center justify-between gap-2">
                    <span className="break-all font-semibold text-neutral-200">
                      {application.discord}
                    </span>
                    <button
                      type="button"
                      onClick={copyDiscord}
                      className="shrink-0 rounded-md p-1 text-neutral-600 transition hover:bg-white/5 hover:text-white"
                      aria-label="Скопировать Discord"
                      title="Скопировать"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </span>
                </Field>
                <Field label="Часовой пояс">{application.timezone || '—'}</Field>
                <Field label="Возраст">{application.age || '—'}</Field>
              </div>
            </section>

            <section className="mt-6">
              <h3 className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-neutral-500">
                <ExternalLink className="h-3.5 w-3.5 text-gold" />
                Площадка и активность
              </h3>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                <Field label="Канал" className="sm:col-span-2">
                  {application.channelUrl && isSafeHttpUrl(application.channelUrl) ? (
                    <a
                      href={application.channelUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 break-all font-semibold text-gold hover:underline"
                    >
                      {application.channelUrl}
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  ) : (
                    <span className="break-all">{application.channelUrl || '—'}</span>
                  )}
                </Field>
                <Field label="Подписчики">{formatNumber(application.subscribers)}</Field>
                <Field label="Часов в неделю">{application.weeklyHours || '—'}</Field>
              </div>
              <div className="mt-2.5">
                <LongText label="Активность на платформах" value={application.platformActivity} />
              </div>
            </section>

            <section className="mt-6 space-y-2.5">
              <h3 className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-neutral-500">
                <UserCheck className="h-3.5 w-3.5 text-gold" />
                Заявка
              </h3>
              <LongText label="Опыт в Minecraft" value={application.experience} />
              <LongText label="Мотивация" value={application.motivation} />
              <LongText label="О себе" value={application.about} />
            </section>

            <section className="mt-6">
              <h3 className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-neutral-500">
                <Calendar className="h-3.5 w-3.5 text-gold" />
                История
              </h3>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                <Field label="Подана">{formatDateTime(application.createdAt)}</Field>
                <Field label="Относительно">{relativeTime(application.createdAt)}</Field>
                <Field label="Изменена">{formatDateTime(application.updatedAt)}</Field>
                <Field label="Смена статуса">{formatDateTime(application.statusChangedAt)}</Field>
                <Field label="Решение принял">
                  {application.decidedByName ?? (application.decidedAt ? '—' : 'Ещё нет')}
                </Field>
                <Field label="Последняя проверка">
                  {application.lastReviewedByName
                    ? `${application.lastReviewedByName} · ${formatDateTime(application.lastReviewedAt)}`
                    : '—'}
                </Field>
              </div>
            </section>

            <section className="mt-6 rounded-2xl border border-gold/15 bg-gold/[0.035] p-4">
              <h3 className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-gold">
                Решение
              </h3>
              <p className="mt-2 text-[11px] leading-relaxed text-neutral-500">
                {STATUS_DESCRIPTIONS[application.status]} Комментарий попадает в письмо игроку.
              </p>

              <label className="label mt-4" htmlFor="moderator-comment">
                Комментарий модератора
              </label>
              <textarea
                id="moderator-comment"
                rows={4}
                className="input resize-y"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="Короткое пояснение для игрока. Для отказа — причина и условия повторной подачи."
                maxLength={3000}
              />
              <div className="mt-1.5 flex items-center justify-between text-[10px] text-neutral-600">
                <span>{comment.length}/3000</span>
                {commentChanged ? <span className="text-gold">Есть несохранённые изменения</span> : <span>Сохранено</span>}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  variant="success"
                  size="sm"
                  onClick={() => setConfirmKind('accept')}
                  disabled={saving || application.status === 'accepted'}
                  leftIcon={<UserCheck className="h-4 w-4" />}
                >
                  Принять
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmKind('reject')}
                  disabled={saving || application.status === 'rejected'}
                  leftIcon={<UserX className="h-4 w-4" />}
                >
                  Отклонить
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={saveComment}
                  loading={saving}
                  disabled={!commentChanged || saving}
                  leftIcon={!saving ? <CheckCircle2 className="h-4 w-4" /> : undefined}
                >
                  Сохранить комментарий
                </Button>
              </div>

              {isDecided ? (
                <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-neutral-600">
                  <Clock3 className="mt-0.5 h-3 w-3 shrink-0" />
                  Решение уже принято. Повторное изменение статуса отправит новое письмо игроку.
                </p>
              ) : null}
            </section>

            <section className="mt-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-neutral-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-gold" />
                  Журнал писем
                </h3>
                {canSendMail ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmKind('resend')}
                    loading={resending}
                    disabled={resending}
                    leftIcon={!resending ? <RefreshCw className="h-3.5 w-3.5" /> : undefined}
                  >
                    Отправить ещё раз
                  </Button>
                ) : null}
              </div>

              <div className="mt-3 space-y-2">
                {logsLoading ? (
                  <div className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-xs text-neutral-500">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Загружаем журнал…
                  </div>
                ) : logsError ? (
                  <div className="rounded-xl border border-red-500/20 bg-red-500/[0.05] p-4 text-xs text-red-300">
                    {logsError}
                  </div>
                ) : logs.length === 0 ? (
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-xs leading-relaxed text-neutral-500">
                    {canSendMail
                      ? 'Писем ещё нет. Автоотправка запускается при смене статуса; при сбое используйте повторную отправку.'
                      : 'Письмо отправится автоматически после принятия или отклонения заявки.'}
                  </div>
                ) : (
                  logs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <MailStateBadge state={log.state} />
                          <span className="text-[10px] font-bold text-neutral-500">
                            {log.trigger === 'manual' ? 'Вручную' : 'Автоматически'} · {log.status}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-neutral-600">
                          {formatDateTime(log.createdAt)}
                        </span>
                      </div>
                      <p className="mt-2 break-all text-[11px] text-neutral-500">{log.to}</p>
                      {log.error ? (
                        <p className="mt-2 flex items-start gap-1.5 break-words rounded-lg bg-red-500/[0.06] p-2 text-[10px] leading-relaxed text-red-300">
                          <MailWarning className="mt-0.5 h-3 w-3 shrink-0" />
                          {log.error}
                        </p>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-white/[0.07] px-5 py-4 sm:px-6">
            <p className="flex items-center gap-1.5 text-[10px] text-neutral-600">
              {application.status === 'accepted' ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              ) : application.status === 'rejected' ? (
                <XCircle className="h-3.5 w-3.5 text-red-400" />
              ) : (
                <Clock3 className="h-3.5 w-3.5 text-amber-400" />
              )}
              {STATUS_DESCRIPTIONS[application.status]}
            </p>
            <Button variant="secondary" size="sm" onClick={onClose}>
              Закрыть
            </Button>
          </div>
        </div>
      </Modal>

      {confirmKind && confirmCopy ? (
        <ConfirmDialog
          open
          title={confirmCopy.title}
          description={
            <>
              <p>{confirmCopy.description}</p>
              {confirmKind !== 'resend' ? (
                <p className="mt-2 rounded-lg border border-white/10 bg-white/[0.03] p-2.5 text-[11px] text-neutral-400">
                  {comment.trim()
                    ? `Комментарий в письме: «${comment.trim().slice(0, 240)}${
                        comment.trim().length > 240 ? '…' : ''
                      }»`
                    : 'Комментарий пуст — письмо уйдёт без пояснения.'}
                </p>
              ) : null}
            </>
          }
          confirmLabel={confirmCopy.label}
          tone={confirmCopy.tone}
          loading={confirmKind === 'resend' ? resending : saving}
          onConfirm={handleConfirm}
          onCancel={() => setConfirmKind(null)}
        />
      ) : null}
    </>
  );
}
