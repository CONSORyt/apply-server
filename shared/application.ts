import { z } from 'zod';
import { APPLICATION_NUMBER_PREFIX } from './constants';

export const APPLICATION_STATUSES = ['pending', 'accepted', 'rejected'] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  pending: 'На рассмотрении',
  accepted: 'Принята',
  rejected: 'Отклонена',
};

export const STATUS_DESCRIPTIONS: Record<ApplicationStatus, string> = {
  pending: 'Заявка ожидает решения администрации.',
  accepted: 'Игрок принят в третий сезон.',
  rejected: 'Заявка отклонена. Повторная подача возможна после окончания кулдауна.',
};

/** Часовые пояса для подсказки в поле ввода. */
export const TIMEZONE_SUGGESTIONS = [
  'UTC+2 (Калининград)',
  'UTC+3 (Москва)',
  'UTC+4 (Самара)',
  'UTC+5 (Екатеринбург)',
  'UTC+6 (Омск)',
  'UTC+7 (Новосибирск)',
  'UTC+8 (Иркутск)',
  'UTC+9 (Якутск)',
  'UTC+10 (Владивосток)',
  'UTC+11 (Магадан)',
  'UTC+12 (Камчатка)',
  'UTC+0 (Лондон)',
  'UTC+1 (Берлин)',
  'UTC+5:30 (Индия)',
  'UTC-5 (Нью-Йорк)',
  'UTC-8 (Лос-Анджелес)',
] as const;

export const CHANNEL_HOSTS = ['youtube.com', 'youtu.be', 'twitch.tv'] as const;

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

const safeText = (min: number, max: number, minMessage: string) =>
  z
    .string({
      required_error: 'Заполните это поле',
      invalid_type_error: 'Поле должно быть текстом',
    })
    .trim()
    .min(min, minMessage)
    .max(max, `Не более ${max} символов`)
    .refine((value) => !CONTROL_CHARS.test(value), 'Недопустимые символы в тексте');

const optionalNumber = (min: number, max: number, label: string) =>
  z.preprocess(
    (value) => {
      if (value === '' || value === null || value === undefined) return undefined;
      if (typeof value === 'string') {
        const normalized = value.replace(',', '.').trim();
        return normalized === '' ? undefined : Number(normalized);
      }
      return value;
    },
    z
      .number({
        required_error: label,
        invalid_type_error: `Укажите ${label.toLowerCase()} числом`,
      })
      .int(`Укажите ${label.toLowerCase()} целым числом`)
      .min(min, `Минимальное значение — ${min}`)
      .max(max, `Максимальное значение — ${max}`),
  );

export function addHttpsProtocol(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function isAllowedChannelUrl(value: string): boolean {
  try {
    const url = new URL(addHttpsProtocol(value));
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
    if (url.username || url.password) return false;
    const host = url.hostname.toLowerCase();
    return CHANNEL_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
  } catch {
    return false;
  }
}

export const channelUrlSchema = z
  .string({
    required_error: 'Укажите ссылку на YouTube или Twitch',
  })
  .trim()
  .min(1, 'Укажите ссылку на канал')
  .max(500, 'Ссылка слишком длинная')
  .transform(addHttpsProtocol)
  .refine(isAllowedChannelUrl, 'Поддерживаются только ссылки YouTube и Twitch');

export const applicationPayloadSchema = z.object({
  minecraftNick: z
    .string({ required_error: 'Укажите Minecraft-никнейм' })
    .trim()
    .min(3, 'Никнейм должен содержать минимум 3 символа')
    .max(16, 'Никнейм Minecraft содержит максимум 16 символов')
    .regex(/^[A-Za-z0-9_]+$/, 'Только латинские буквы, цифры и подчёркивание'),

  age: optionalNumber(6, 99, 'Укажите возраст'),

  email: z
    .string({ required_error: 'Укажите электронную почту' })
    .trim()
    .toLowerCase()
    .max(254, 'Адрес электронной почты слишком длинный')
    .email('Укажите корректный адрес электронной почты'),

  discord: z
    .string({ required_error: 'Укажите Discord' })
    .trim()
    .min(2, 'Укажите Discord-никнейм')
    .max(64, 'Discord-никнейм слишком длинный')
    .regex(
      /^[A-Za-z0-9._#-]+$/,
      'Только латинские буквы, цифры и символы . _ # -',
    ),

  timezone: safeText(2, 64, 'Укажите часовой пояс'),

  experience: safeText(20, 2000, 'Расскажите об опыте минимум в 20 символах'),

  weeklyHours: optionalNumber(1, 168, 'Укажите, сколько часов в неделю вы готовы уделять серверу'),

  channelUrl: channelUrlSchema,

  subscribers: optionalNumber(0, 2_000_000_000, 'Укажите количество подписчиков'),

  platformActivity: safeText(
    20,
    2000,
    'Опишите активность на видеоплатформах минимум в 20 символах',
  ),

  motivation: safeText(50, 3000, 'Расскажите о мотивации минимум в 50 символах'),

  about: safeText(50, 3000, 'Расскажите о себе минимум в 50 символах'),

  rulesAccepted: z
    .boolean({ required_error: 'Необходимо принять правила сервера' })
    .refine((value) => value === true, 'Необходимо принять правила сервера и политику конфиденциальности'),

  /** Ловушка для ботов: человек это поле не видит и не заполняет. */
  honeypot: z.string().max(0, 'Проверка не пройдена').optional().default(''),

  /** Идемпотентный идентификатор отправки, защищает от дублей при сетевых повторах. */
  submissionId: z
    .string({ required_error: 'Не удалось подготовить отправку. Обновите страницу.' })
    .uuid('Некорректный идентификатор отправки'),
});

export type ApplicationPayload = z.input<typeof applicationPayloadSchema>;
export type ApplicationInput = z.output<typeof applicationPayloadSchema>;

export const reviewApplicationSchema = z
  .object({
    applicationId: z.string().trim().min(1).max(128),
    status: z.enum(APPLICATION_STATUSES).optional(),
    moderatorComment: z
      .string()
      .trim()
      .max(3000, 'Комментарий не должен превышать 3000 символов')
      .optional(),
    expectedStatus: z.enum(APPLICATION_STATUSES).optional(),
  })
  .refine(
    (value) => value.status !== undefined || value.moderatorComment !== undefined,
    'Нет изменений для сохранения',
  );

export type ReviewApplicationPayload = z.input<typeof reviewApplicationSchema>;

export function normalizeNick(nickname: string): string {
  return nickname.trim().toLowerCase();
}

export function formatApplicationNumber(sequence: number): string {
  return `${APPLICATION_NUMBER_PREFIX}-${String(Math.max(1, Math.trunc(sequence))).padStart(4, '0')}`;
}

export function isApplicationStatus(value: unknown): value is ApplicationStatus {
  return typeof value === 'string' && (APPLICATION_STATUSES as readonly string[]).includes(value);
}

export function getStatusLabel(status: ApplicationStatus | string): string {
  return isApplicationStatus(status) ? STATUS_LABELS[status] : 'Неизвестно';
}
