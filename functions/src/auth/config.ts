/**
 * Конфигурация единственной серверной учётной записи администратора.
 * Пароль здесь не хранится: только scrypt-хеш в Firestore
 * (adminAuth/account), который создаётся/меняется CLI-скриптом.
 */

export const ADMIN_EMAIL = 'supp-goldencraft@outlook.com';
export const ADMIN_DISPLAY_NAME = 'Администратор';
export const ADMIN_ROLE = 'owner' as const;

export const ACCOUNT_DOC_PATH = 'adminAuth/account';
export const SESSIONS_COLLECTION = 'adminSessions';
export const LOGIN_LIMITS_COLLECTION = 'adminLoginLimits';

/** Время жизни серверной сессии — 12 часов (абсолютное, не продлевается). */
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

/** Cookie с токеном сессии. */
export const SESSION_COOKIE_NAME = '__Host-gc_admin_session';
export const SESSION_COOKIE_MAX_AGE_SECONDS = Math.floor(SESSION_TTL_MS / 1000);

/**
 * Ограничение попыток входа: не более 5 неудачных попыток за 15 минут
 * отдельно по IP и по нормализованному email (хешируются с солью).
 */
export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;

/** Ограничение размера JSON-тела запроса к API. */
export const MAX_JSON_BODY_BYTES = 32 * 1024;
