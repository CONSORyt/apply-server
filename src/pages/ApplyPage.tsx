import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  Mail,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  applicationPayloadSchema,
  TIMEZONE_SUGGESTIONS,
  type ApplicationPayload,
} from '@shared/application';
import { MINECRAFT_VERSION, SUPPORT_EMAIL, TOTAL_SEATS } from '@shared/constants';
import { isFirebaseConfigured } from '@/lib/firebase';
import { submitApplication } from '@/lib/api';
import { normalizeError, getRetryAfter } from '@/lib/errors';
import { usePageMeta } from '@/lib/seo';
import { usePublicStats } from '@/hooks/usePublicStats';
import { useToast } from '@/context/ToastContext';
import { cn, formatDateTime } from '@/lib/utils';
import { Button, ButtonLink } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { FormField } from '@/components/ui/FormField';

interface FormValues {
  minecraftNick: string;
  age: string;
  email: string;
  discord: string;
  timezone: string;
  experience: string;
  weeklyHours: string;
  channelUrl: string;
  subscribers: string;
  platformActivity: string;
  motivation: string;
  about: string;
  rulesAccepted: boolean;
}

type StepField = keyof FormValues;

const STEP_FIELDS: StepField[][] = [
  ['minecraftNick', 'age', 'email', 'discord', 'timezone'],
  ['experience', 'weeklyHours', 'channelUrl', 'subscribers', 'platformActivity'],
  ['motivation', 'about', 'rulesAccepted'],
];

const STEP_LABELS = [
  { title: 'Игрок', description: 'Основные данные' },
  { title: 'Контент', description: 'Опыт и площадки' },
  { title: 'О себе', description: 'Мотивация и правила' },
];

function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC+3 (Москва)';
  } catch {
    return 'UTC+3 (Москва)';
  }
}

const INITIAL_VALUES: FormValues = {
  minecraftNick: '',
  age: '',
  email: '',
  discord: '',
  timezone: '',
  experience: '',
  weeklyHours: '',
  channelUrl: '',
  subscribers: '',
  platformActivity: '',
  motivation: '',
  about: '',
  rulesAccepted: false,
};

function getPayload(
  values: FormValues,
  honeypot: string,
  submissionId: string,
): ApplicationPayload {
  return {
    ...values,
    honeypot,
    submissionId,
  };
}

interface SuccessState {
  applicationNumber: string;
  duplicate: boolean;
  nick: string;
  email: string;
}

export function ApplyPage() {
  const { stats, loading: statsLoading } = usePublicStats();
  const toast = useToast();

  const [values, setValues] = useState<FormValues>(() => ({
    ...INITIAL_VALUES,
    timezone: detectTimezone(),
  }));
  const [honeypot, setHoneypot] = useState('');
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<SuccessState | null>(null);
  const [serverClosed, setServerClosed] = useState(false);
  const submissionIdRef = useRef<string>(crypto.randomUUID());
  const formRef = useRef<HTMLDivElement>(null);

  const seatsFull =
    serverClosed || (!statsLoading && (!stats.applicationsOpen || stats.availableSeats <= 0));
  const disabled = submitting || seatsFull || !isFirebaseConfigured;

  usePageMeta({
    title: 'Заявка на Golden Craft Season 3 — Minecraft SMP',
    description:
      'Заполните заявку на участие в третьем сезоне Golden Craft. Minecraft 1.21.11, Paper, SMP, 30 мест. Форма с проверкой данных и защитой от повторных отправок.',
    path: '/apply',
  });

  const platformHost = useMemo(() => {
    try {
      return new URL(values.channelUrl.startsWith('http') ? values.channelUrl : `https://${values.channelUrl}`)
        .hostname;
    } catch {
      return '—';
    }
  }, [values.channelUrl]);

  const progress = ((step + 1) / STEP_LABELS.length) * 100;

  function updateField<K extends keyof FormValues>(field: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setFormError(null);
  }

  function validateFields(fields: StepField[]): boolean {
    const result = applicationPayloadSchema.safeParse(
      getPayload(values, honeypot, submissionIdRef.current),
    );

    const nextErrors: Record<string, string> = { ...errors };
    for (const field of fields) delete nextErrors[field];

    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (typeof field === 'string' && fields.includes(field as StepField)) {
          if (!nextErrors[field]) nextErrors[field] = issue.message;
        }
      }
    }

    setErrors(nextErrors);
    return !fields.some((field) => nextErrors[field]);
  }

  function scrollToForm() {
    const element = formRef.current;
    if (!element) return;
    const top = element.getBoundingClientRect().top + window.scrollY - 100;
    window.scrollTo({ top, behavior: 'smooth' });
  }

  function goNext() {
    if (!validateFields(STEP_FIELDS[step] ?? [])) {
      setFormError('Проверьте поля, отмеченные красным, и попробуйте снова.');
      scrollToForm();
      return;
    }
    setFormError(null);
    setStep((current) => Math.min(STEP_LABELS.length - 1, current + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function goBack() {
    setFormError(null);
    setStep((current) => Math.max(0, current - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (step < STEP_LABELS.length - 1) {
      goNext();
      return;
    }

    if (disabled) {
      if (seatsFull) {
        setFormError('Приём заявок закрыт: свободных мест не осталось.');
      } else if (!isFirebaseConfigured) {
        setFormError('Сервис приёма заявок временно недоступен. Напишите на почту поддержки.');
      }
      return;
    }

    const result = applicationPayloadSchema.safeParse(
      getPayload(values, honeypot, submissionIdRef.current),
    );

    if (!result.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (typeof field === 'string' && !nextErrors[field]) nextErrors[field] = issue.message;
      }
      setErrors(nextErrors);

      const firstBrokenStep = STEP_FIELDS.findIndex((fields) =>
        fields.some((field) => nextErrors[field]),
      );
      if (firstBrokenStep >= 0) setStep(firstBrokenStep);
      setFormError('Заявка не отправлена. Проверьте выделенные поля.');
      scrollToForm();
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const response = await submitApplication(
        getPayload(values, honeypot, submissionIdRef.current),
      );

      setSuccess({
        applicationNumber: response.applicationNumber,
        duplicate: response.duplicate,
        nick: values.minecraftNick.trim(),
        email: values.email.trim(),
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      toast.success(
        response.duplicate ? 'Заявка уже была сохранена' : 'Заявка отправлена',
        `Номер: ${response.applicationNumber}`,
      );
    } catch (error) {
      const normalized = normalizeError(error);
      let message = normalized.message;

      const retryAfter = getRetryAfter(normalized.details);
      if (retryAfter && !message.toLowerCase().includes('после')) {
        message += ` Повторите попытку после ${formatDateTime(retryAfter)}.`;
      }
      if (normalized.details?.reason === 'SEASON_FULL') {
        setServerClosed(true);
      }
      if (
        typeof normalized.details?.applicationNumber === 'string' &&
        normalized.details.applicationNumber
      ) {
        message += ` Номер существующей заявки: ${normalized.details.applicationNumber}.`;
      }

      setFormError(message);

      if (normalized.fieldErrors) {
        const mapped: Record<string, string> = {};
        for (const [field, fieldMessage] of Object.entries(normalized.fieldErrors)) {
          if (typeof fieldMessage === 'string') mapped[field] = fieldMessage;
        }
        setErrors(mapped);
        const firstBrokenStep = STEP_FIELDS.findIndex((fields) =>
          fields.some((field) => mapped[field]),
        );
        if (firstBrokenStep >= 0) setStep(firstBrokenStep);
      }

      if (import.meta.env.DEV) console.error('[Golden Craft] submit failed', error);
      scrollToForm();
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return <ApplicationSuccess data={success} />;
  }

  return (
    <div className="relative overflow-hidden pb-24 pt-12 sm:pt-16">
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,201,40,0.09),transparent_65%)] blur-2xl"
        aria-hidden="true"
      />

      <div className="container-shell relative">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <span className="eyebrow">Набор в Season III</span>
            <h1 className="mt-4 text-4xl font-extrabold leading-[1.04] tracking-[-0.04em] sm:text-5xl lg:text-[56px]">
              Заявка на третий сезон
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-neutral-400 sm:text-[15px]">
              Расскажите о себе честно и подробно. Заявка не требует регистрации аккаунта на
              сайте, но все поля обязательны для рассмотрения.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/20 bg-gold/[0.06] px-4 py-2 text-[11px] font-bold text-gold">
              <Users className="h-3.5 w-3.5" />
              {statsLoading
                ? `${TOTAL_SEATS} мест`
                : `${stats.availableSeats} из ${stats.totalSeats} свободно`}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-[11px] font-bold text-neutral-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Без регистрации
            </span>
          </div>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
          <div ref={formRef} className="surface overflow-hidden rounded-3xl">
            <div className="border-b border-white/[0.07] px-5 py-5 sm:px-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-neutral-500">
                    Шаг {step + 1} из {STEP_LABELS.length}
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-white">
                    {STEP_LABELS[step]?.title}
                    <span className="ml-2 text-xs font-medium text-neutral-500">
                      {STEP_LABELS[step]?.description}
                    </span>
                  </h2>
                </div>
                <span className="font-mono text-[10px] text-neutral-600">
                  {Math.round(progress)}%
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                {STEP_LABELS.map((label, index) => (
                  <div key={label.title} className="min-w-0">
                    <div
                      className={cn(
                        'h-1 rounded-full transition-colors duration-300',
                        index <= step ? 'bg-gold' : 'bg-white/[0.08]',
                      )}
                    />
                    <p
                      className={cn(
                        'mt-2 truncate text-[9px] font-extrabold uppercase tracking-[0.14em]',
                        index === step
                          ? 'text-gold'
                          : index < step
                            ? 'text-neutral-400'
                            : 'text-neutral-700',
                      )}
                    >
                      {label.title}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={handleSubmit} noValidate>
              <div className="space-y-6 px-5 py-6 sm:px-8 sm:py-8">
                {!isFirebaseConfigured ? (
                  <div className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-4 text-xs leading-relaxed text-amber-200">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-bold">Приём заявок временно недоступен</p>
                      <p className="mt-1 text-amber-200/70">
                        Напишите на {SUPPORT_EMAIL}, если это повторяется. Мы уже работаем над
                        подключением формы.
                      </p>
                    </div>
                  </div>
                ) : null}

                {seatsFull ? (
                  <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/[0.06] p-4 text-xs leading-relaxed text-red-200">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-bold">Свободных мест не осталось</p>
                      <p className="mt-1 text-red-200/70">
                        Все {TOTAL_SEATS} мест заняты. Приём новых заявок закрыт.
                      </p>
                    </div>
                  </div>
                ) : null}

                {formError ? (
                  <div
                    className="flex items-start gap-3 rounded-xl border border-red-500/25 bg-red-500/[0.07] p-4 text-xs leading-relaxed text-red-200"
                    role="alert"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>{formError}</p>
                  </div>
                ) : null}

                {step === 0 ? (
                  <div className="grid gap-5 sm:grid-cols-2">
                    <FormField
                      label="Minecraft никнейм"
                      htmlFor="minecraftNick"
                      required
                      error={errors.minecraftNick}
                      hint="От 3 до 16 символов: латинские буквы, цифры и _."
                    >
                      <input
                        id="minecraftNick"
                        className={cn('input', errors.minecraftNick && 'input-error')}
                        value={values.minecraftNick}
                        onChange={(event) => updateField('minecraftNick', event.target.value)}
                        placeholder="Notch_2026"
                        autoComplete="username"
                        spellCheck={false}
                        maxLength={16}
                        aria-invalid={Boolean(errors.minecraftNick)}
                      />
                    </FormField>

                    <FormField
                      label="Возраст"
                      htmlFor="age"
                      required
                      error={errors.age}
                      hint="Укажите реальный возраст."
                    >
                      <input
                        id="age"
                        type="number"
                        min={6}
                        max={99}
                        className={cn('input', errors.age && 'input-error')}
                        value={values.age}
                        onChange={(event) => updateField('age', event.target.value)}
                        placeholder="18"
                        inputMode="numeric"
                        aria-invalid={Boolean(errors.age)}
                      />
                    </FormField>

                    <FormField
                      label="Электронная почта"
                      htmlFor="email"
                      required
                      error={errors.email}
                      hint="На этот адрес придёт решение по заявке."
                    >
                      <input
                        id="email"
                        type="email"
                        className={cn('input', errors.email && 'input-error')}
                        value={values.email}
                        onChange={(event) => updateField('email', event.target.value)}
                        placeholder="player@example.com"
                        autoComplete="email"
                        spellCheck={false}
                        aria-invalid={Boolean(errors.email)}
                      />
                    </FormField>

                    <FormField
                      label="Discord"
                      htmlFor="discord"
                      required
                      error={errors.discord}
                      hint="Никнейм, например player или player#1234."
                    >
                      <input
                        id="discord"
                        className={cn('input', errors.discord && 'input-error')}
                        value={values.discord}
                        onChange={(event) => updateField('discord', event.target.value)}
                        placeholder="player"
                        autoComplete="off"
                        spellCheck={false}
                        maxLength={64}
                        aria-invalid={Boolean(errors.discord)}
                      />
                    </FormField>

                    <FormField
                      label="Часовой пояс"
                      htmlFor="timezone"
                      required
                      error={errors.timezone}
                      hint="Определён автоматически. Можно указать вручную, например UTC+3 (Москва)."
                      className="sm:col-span-2"
                    >
                      <input
                        id="timezone"
                        className={cn('input', errors.timezone && 'input-error')}
                        value={values.timezone}
                        onChange={(event) => updateField('timezone', event.target.value)}
                        placeholder="UTC+3 (Москва)"
                        list="timezone-suggestions"
                        autoComplete="off"
                        aria-invalid={Boolean(errors.timezone)}
                      />
                      <datalist id="timezone-suggestions">
                        {TIMEZONE_SUGGESTIONS.map((zone) => (
                          <option key={zone} value={zone} />
                        ))}
                      </datalist>
                    </FormField>
                  </div>
                ) : null}

                {step === 1 ? (
                  <div className="grid gap-5 sm:grid-cols-2">
                    <FormField
                      label="Опыт игры в Minecraft"
                      htmlFor="experience"
                      required
                      error={errors.experience}
                      hint={`${values.experience.length}/2000. Расскажите, где и как долго играли.`}
                      className="sm:col-span-2"
                    >
                      <textarea
                        id="experience"
                        rows={5}
                        className={cn('input resize-y', errors.experience && 'input-error')}
                        value={values.experience}
                        onChange={(event) => updateField('experience', event.target.value)}
                        placeholder="Например: играю с 2014 года, участвовал в SMP-проектах, знаком с механиками Paper..."
                        maxLength={2000}
                        aria-invalid={Boolean(errors.experience)}
                      />
                    </FormField>

                    <FormField
                      label="Часов в неделю на сервере"
                      htmlFor="weeklyHours"
                      required
                      error={errors.weeklyHours}
                      hint="Реалистичная оценка: от 1 до 168 часов."
                    >
                      <input
                        id="weeklyHours"
                        type="number"
                        min={1}
                        max={168}
                        className={cn('input', errors.weeklyHours && 'input-error')}
                        value={values.weeklyHours}
                        onChange={(event) => updateField('weeklyHours', event.target.value)}
                        placeholder="12"
                        inputMode="numeric"
                        aria-invalid={Boolean(errors.weeklyHours)}
                      />
                    </FormField>

                    <FormField
                      label="Количество подписчиков"
                      htmlFor="subscribers"
                      required
                      error={errors.subscribers}
                      hint="Суммарно на основной площадке. Можно указать 0."
                    >
                      <input
                        id="subscribers"
                        type="number"
                        min={0}
                        className={cn('input', errors.subscribers && 'input-error')}
                        value={values.subscribers}
                        onChange={(event) => updateField('subscribers', event.target.value)}
                        placeholder="1500"
                        inputMode="numeric"
                        aria-invalid={Boolean(errors.subscribers)}
                      />
                    </FormField>

                    <FormField
                      label="Ссылка на YouTube или Twitch"
                      htmlFor="channelUrl"
                      required
                      error={errors.channelUrl}
                      hint="Полная ссылка на канал или основной ролик."
                      className="sm:col-span-2"
                    >
                      <input
                        id="channelUrl"
                        type="url"
                        className={cn('input', errors.channelUrl && 'input-error')}
                        value={values.channelUrl}
                        onChange={(event) => updateField('channelUrl', event.target.value)}
                        placeholder="https://youtube.com/@yourchannel"
                        autoComplete="url"
                        spellCheck={false}
                        aria-invalid={Boolean(errors.channelUrl)}
                      />
                    </FormField>

                    <FormField
                      label="Активность на видеоплатформах"
                      htmlFor="platformActivity"
                      required
                      error={errors.platformActivity}
                      hint={`${values.platformActivity.length}/2000. Формат, частота публикаций, аудитория.`}
                      className="sm:col-span-2"
                    >
                      <textarea
                        id="platformActivity"
                        rows={5}
                        className={cn('input resize-y', errors.platformActivity && 'input-error')}
                        value={values.platformActivity}
                        onChange={(event) => updateField('platformActivity', event.target.value)}
                        placeholder="Например: выпускаю 2 видео в неделю и провожу стримы по выходным..."
                        maxLength={2000}
                        aria-invalid={Boolean(errors.platformActivity)}
                      />
                    </FormField>
                  </div>
                ) : null}

                {step === 2 ? (
                  <div className="space-y-6">
                    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-neutral-500">
                        Проверьте основное
                      </p>
                      <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <p className="text-neutral-600">Ник</p>
                          <p className="mt-0.5 truncate font-mono font-bold text-neutral-200">
                            {values.minecraftNick || '—'}
                          </p>
                        </div>
                        <div>
                          <p className="text-neutral-600">Возраст</p>
                          <p className="mt-0.5 font-bold text-neutral-200">{values.age || '—'}</p>
                        </div>
                        <div>
                          <p className="text-neutral-600">Площадка</p>
                          <p className="mt-0.5 truncate font-bold text-neutral-200">
                            {platformHost}
                          </p>
                        </div>
                        <div>
                          <p className="text-neutral-600">Почта</p>
                          <p className="mt-0.5 truncate font-bold text-neutral-200">
                            {values.email || '—'}
                          </p>
                        </div>
                      </div>
                    </div>

                    <FormField
                      label="Почему вы хотите попасть на Golden Craft"
                      htmlFor="motivation"
                      required
                      error={errors.motivation}
                      hint={`${values.motivation.length}/3000. Минимум 50 символов.`}
                    >
                      <textarea
                        id="motivation"
                        rows={6}
                        className={cn('input resize-y', errors.motivation && 'input-error')}
                        value={values.motivation}
                        onChange={(event) => updateField('motivation', event.target.value)}
                        placeholder="Что именно привлекает в формате без приватов? Какую роль хотите занять в сообществе?"
                        maxLength={3000}
                        aria-invalid={Boolean(errors.motivation)}
                      />
                    </FormField>

                    <FormField
                      label="Рассказ о себе"
                      htmlFor="about"
                      required
                      error={errors.about}
                      hint={`${values.about.length}/3000. Минимум 50 символов.`}
                    >
                      <textarea
                        id="about"
                        rows={6}
                        className={cn('input resize-y', errors.about && 'input-error')}
                        value={values.about}
                        onChange={(event) => updateField('about', event.target.value)}
                        placeholder="Чем увлекаетесь, какой у вас стиль игры, что умеете делать в Minecraft?"
                        maxLength={3000}
                        aria-invalid={Boolean(errors.about)}
                      />
                    </FormField>

                    <div>
                      <label
                        className={cn(
                          'flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition sm:p-5',
                          errors.rulesAccepted
                            ? 'border-red-500/40 bg-red-500/[0.04]'
                            : 'border-white/[0.09] bg-white/[0.02] hover:border-gold/30',
                        )}
                      >
                        <input
                          type="checkbox"
                          className="mt-0.5 h-4 w-4 shrink-0 accent-gold"
                          checked={values.rulesAccepted}
                          onChange={(event) => updateField('rulesAccepted', event.target.checked)}
                          aria-invalid={Boolean(errors.rulesAccepted)}
                        />
                        <span className="text-xs leading-relaxed text-neutral-400">
                          Я принимаю{' '}
                          <Link to="/#rules" className="link-gold">
                            правила сервера
                          </Link>{' '}
                          и согласен на{' '}
                          <Link to="/privacy" className="link-gold">
                            обработку персональных данных
                          </Link>{' '}
                          для рассмотрения заявки. Я понимаю, что PvP, гриферство и воровство
                          разрешены, а приваты отсутствуют.
                        </span>
                      </label>
                      {errors.rulesAccepted ? (
                        <p className="field-error" role="alert">
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          {errors.rulesAccepted}
                        </p>
                      ) : null}
                    </div>

                    <div className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
                      <label htmlFor="website">Website</label>
                      <input
                        id="website"
                        name="website"
                        type="text"
                        tabIndex={-1}
                        autoComplete="off"
                        value={honeypot}
                        onChange={(event) => setHoneypot(event.target.value)}
                      />
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-white/[0.07] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
                {step > 0 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={goBack}
                    leftIcon={<ArrowLeft className="h-4 w-4" />}
                  >
                    Назад
                  </Button>
                ) : (
                  <Link
                    to="/"
                    className="inline-flex items-center justify-center gap-2 py-2 text-xs font-bold text-neutral-500 transition hover:text-white"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    На главную
                  </Link>
                )}

                {step < STEP_LABELS.length - 1 ? (
                  <Button
                    type="submit"
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                    className="w-full sm:w-auto"
                  >
                    Далее
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    size="lg"
                    loading={submitting}
                    disabled={disabled}
                    leftIcon={!submitting ? <Send className="h-4 w-4" /> : undefined}
                    className="w-full sm:w-auto"
                  >
                    {submitting ? 'Отправляем…' : 'Отправить заявку'}
                  </Button>
                )}
              </div>
            </form>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24">
            <div className="surface-gold rounded-2xl p-5">
              <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-gold">
                <Sparkles className="h-3.5 w-3.5" />
                Season III
              </div>
              <p className="mt-3 text-sm font-bold leading-snug text-white">
                Одна заявка — один Minecraft-ник.
              </p>
              <p className="mt-2 text-[11px] leading-relaxed text-neutral-400">
                Повторная отправка с тем же ником блокируется сервером. После отказа подача
                снова откроется после окончания кулдауна.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-white/[0.07] bg-black/25 px-3 py-2.5">
                  <p className="text-[9px] uppercase tracking-wider text-neutral-600">Мест</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-neutral-200">
                    {stats.totalSeats}
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-black/25 px-3 py-2.5">
                  <p className="text-[9px] uppercase tracking-wider text-neutral-600">Версия</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-neutral-200">
                    {MINECRAFT_VERSION}
                  </p>
                </div>
              </div>
            </div>

            <div className="surface rounded-2xl p-5">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-neutral-500">
                Что проверит модератор
              </p>
              <ul className="mt-3 space-y-2.5">
                {[
                  'Реальность и полнота данных',
                  'Опыт игры и активность на площадке',
                  'Актуальность Discord',
                  'Мотивация и адекватность',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2 text-[11px] text-neutral-400">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5">
              <div className="flex items-start gap-2.5">
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <div>
                  <p className="text-xs font-bold text-neutral-200">Ответ придёт на почту</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-neutral-500">
                    Не отправляйте заявку повторно. Проверяйте «Спам» и правильность адреса.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5 px-1 text-[11px] leading-relaxed text-neutral-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Данные видны только администрации. Публичного профиля игрока на сайте нет.
              </span>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function ApplicationSuccess({ data }: { data: SuccessState }) {
  return (
    <div className="relative overflow-hidden pb-24 pt-16 sm:pt-24">
      <div
        className="pointer-events-none absolute left-1/2 top-0 h-[520px] w-[800px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(34,197,94,0.11),transparent_65%)] blur-2xl"
        aria-hidden="true"
      />
      <div className="container-shell relative">
        <div className="mx-auto max-w-2xl">
          <div className="surface overflow-hidden rounded-3xl">
            <div className="border-b border-white/[0.07] bg-gradient-to-b from-emerald-500/[0.07] to-transparent px-6 py-10 text-center sm:px-10">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-emerald-500/25 bg-emerald-500/10 text-emerald-400 shadow-[0_0_50px_-12px_rgba(34,197,94,0.55)]">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <p className="mt-5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-emerald-400">
                {data.duplicate ? 'Заявка уже сохранена' : 'Заявка отправлена'}
              </p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.03em] text-white sm:text-4xl">
                {data.duplicate ? 'Мы нашли вашу заявку' : 'Спасибо, заявка принята'}
              </h1>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-neutral-400">
                {data.duplicate
                  ? 'Повторная отправка не создала дубль. Используйте номер ниже для связи с администрацией.'
                  : 'Данные сохранены. Администрация рассмотрит заявку вручную, решение придёт на указанную почту.'}
              </p>
            </div>

            <div className="px-6 py-7 sm:px-10">
              <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-gold/20 bg-gold/[0.04] p-5 sm:flex-row">
                <div>
                  <p className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-neutral-500">
                    Номер заявки
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-gold sm:text-3xl">
                    {data.applicationNumber}
                  </p>
                </div>
                <CopyButton
                  value={data.applicationNumber}
                  label="Скопировать номер"
                  className="w-full justify-center sm:w-auto"
                />
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                  <p className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-neutral-600">
                    Игрок
                  </p>
                  <p className="mt-1 truncate font-mono text-sm font-bold text-neutral-200">
                    {data.nick}
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                  <p className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-neutral-600">
                    Почта для ответа
                  </p>
                  <p className="mt-1 truncate text-sm font-bold text-neutral-200">{data.email}</p>
                </div>
              </div>

              <div className="mt-7 space-y-3">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-neutral-500">
                  Что дальше
                </p>
                <ol className="space-y-3">
                  {[
                    'Сохраните номер заявки — он пригодится при переписке.',
                    'Не отправляйте новую заявку с этим ником: это заблокирует проверка дублей.',
                    'Следите за почтой и папкой «Спам». Решение придёт автоматически.',
                  ].map((item, index) => (
                    <li key={item} className="flex gap-3 text-xs leading-relaxed text-neutral-400">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-gold/25 bg-gold/[0.07] font-mono text-[9px] text-gold">
                        {index + 1}
                      </span>
                      {item}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-7 flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 text-[11px] leading-relaxed text-neutral-500">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <span>
                  Вопросы по заявке: {SUPPORT_EMAIL}. При обращении укажите номер{' '}
                  <span className="font-mono text-neutral-300">{data.applicationNumber}</span>.
                </span>
              </div>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <ButtonLink to="/" className="w-full sm:w-auto" variant="secondary">
                  На главную
                </ButtonLink>
                <ButtonLink to="/#rules" className="w-full sm:w-auto" variant="ghost">
                  Прочитать правила
                </ButtonLink>
              </div>
            </div>
          </div>

          <p className="mt-6 text-center text-[11px] leading-relaxed text-neutral-600">
            Заявка не публикуется на сайте. Доступ к ней есть только у администрации.
          </p>
        </div>
      </div>
    </div>
  );
}
