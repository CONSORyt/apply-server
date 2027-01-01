export interface NormalizedError {
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
  details?: Record<string, unknown>;
}

const API_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Неверный email или пароль.',
  TOO_MANY_ATTEMPTS: 'Слишком много попыток входа. Попробуйте позже.',
  UNAUTHENTICATED: 'Требуется вход в аккаунт администратора.',
  CSRF_INVALID: 'Проверка безопасности не пройдена. Обновите страницу и попробуйте снова.',
  INVALID_CURRENT_PASSWORD: 'Неверный текущий пароль.',
  NETWORK_ERROR: 'Нет соединения с сервером. Проверьте интернет и попробуйте ещё раз.',
  WEAK_PASSWORD: 'Пароль не соответствует требованиям безопасности.',
};

const GENERIC_MESSAGES: Record<string, string> = {
  'permission-denied': 'Недостаточно прав для этого действия.',
  unauthenticated: 'Требуется вход в аккаунт.',
  unavailable: 'Сервис временно недоступен. Проверьте соединение и попробуйте ещё раз.',
  'network-request-failed': 'Нет соединения с сервером. Проверьте интернет.',
  'failed-precondition': 'Действие сейчас невозможно. Обновите страницу и попробуйте ещё раз.',
  'resource-exhausted': 'Слишком много запросов. Попробуйте позже.',
  'deadline-exceeded': 'Сервер отвечает слишком долго. Попробуйте ещё раз.',
  internal: 'Внутренняя ошибка сервера. Попробуйте ещё раз через пару минут.',
};

export function normalizeError(error: unknown): NormalizedError {
  const raw = error as {
    code?: string;
    message?: string;
    details?: unknown;
    status?: number;
  } | null;

  const rawCode = typeof raw?.code === 'string' ? raw.code : '';
  const code = rawCode.replace(/^functions\//, '').replace(/^firestore\//, '') || 'unknown';
  const details =
    raw?.details && typeof raw.details === 'object'
      ? (raw.details as Record<string, unknown>)
      : undefined;

  const fieldErrors =
    details?.fieldErrors && typeof details.fieldErrors === 'object'
      ? (details.fieldErrors as Record<string, string>)
      : undefined;

  const isHttpApiError = typeof raw?.status === 'number';
  let message = '';

  if (rawCode.startsWith('functions/') && raw?.message) {
    message = raw.message;
  } else if (isHttpApiError) {
    message = raw?.message || API_MESSAGES[code] || 'Не удалось выполнить запрос. Попробуйте ещё раз.';
  } else if (API_MESSAGES[code]) {
    message = API_MESSAGES[code]!;
  } else if (GENERIC_MESSAGES[code]) {
    message = GENERIC_MESSAGES[code]!;
  } else if (raw?.message && !raw.message.toLowerCase().includes('firebase')) {
    message = raw.message;
  } else {
    message = 'Что-то пошло не так. Попробуйте ещё раз.';
  }

  if (typeof details?.error === 'string' && code === 'internal') {
    message = details.error;
  }

  return {
    code: rawCode || code,
    message,
    fieldErrors,
    details,
  };
}

export function getRetryAfter(details: Record<string, unknown> | undefined): Date | null {
  if (!details || typeof details.retryAfter !== 'string') return null;
  const date = new Date(details.retryAfter);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function messageFromError(error: unknown): string {
  return normalizeError(error).message;
}
