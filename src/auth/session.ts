import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Timestamp } from 'firebase-admin/firestore';
import { db } from '../firebase';
import { ApiError } from '../http/api';
import {
  ACCOUNT_DOC_PATH,
  ADMIN_DISPLAY_NAME,
  ADMIN_EMAIL,
  SESSION_COOKIE_MAX_AGE_SECONDS,
  SESSION_COOKIE_NAME,
  SESSIONS_COLLECTION,
  SESSION_TTL_MS,
} from './config';

export interface AdminAccount {
  email: string;
  passwordHash: string;
  passwordVersion: number;
}

export interface AdminIdentity {
  email: string;
  displayName: string;
  role: 'owner';
}

export interface AdminSession extends AdminIdentity {
  sessionId: string;
  csrfToken: string;
  expiresAt: number;
}

export const ADMIN_IDENTITY: AdminIdentity = {
  email: ADMIN_EMAIL,
  displayName: ADMIN_DISPLAY_NAME,
  role: 'owner',
};

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function safeEqualText(a: string, b: string): boolean {
  return timingSafeEqual(
    createHash('sha256').update(a, 'utf8').digest(),
    createHash('sha256').update(b, 'utf8').digest(),
  );
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function parseAccountData(data: Record<string, unknown> | undefined): AdminAccount | null {
  if (!data) return null;
  const passwordHash = data.passwordHash;
  if (typeof passwordHash !== 'string' || !passwordHash.startsWith('scrypt$')) return null;
  const rawVersion = Number(data.passwordVersion ?? 1);
  const passwordVersion = Number.isFinite(rawVersion) && rawVersion >= 1 ? Math.floor(rawVersion) : 1;
  return {
    email: typeof data.email === 'string' && data.email.trim() ? normalizeEmail(data.email) : ADMIN_EMAIL,
    passwordHash,
    passwordVersion,
  };
}

export async function getAdminAccount(): Promise<AdminAccount | null> {
  const snapshot = await db.doc(ACCOUNT_DOC_PATH).get();
  return parseAccountData(snapshot.exists ? snapshot.data() : undefined);
}

function timestampToMillis(value: unknown): number | null {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

export function hashSessionToken(token: string): string {
  return sha256Hex(token);
}

export function readCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    const key = part.slice(0, separator).trim();
    if (key !== name) continue;
    const rawValue = part.slice(separator + 1).trim();
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return rawValue;
    }
  }
  return null;
}

export function extractSessionToken(req: Request): string | null {
  return readCookie(req.headers.get('cookie') ?? undefined, SESSION_COOKIE_NAME);
}

export function buildSessionCookie(token: string): string {
  const expires = new Date(Date.now() + SESSION_TTL_MS).toUTCString();
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=Lax',
    `Max-Age=${SESSION_COOKIE_MAX_AGE_SECONDS}`,
    `Expires=${expires}`,
  ].join('; ');
}

export function buildClearSessionCookie(): string {
  return [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=Lax',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ].join('; ');
}

export interface CreatedSession {
  token: string;
  csrfToken: string;
  expiresAt: number;
}

/**
 * Создаёт серверную сессию. В Firestore хранится только SHA-256 токена
 * cookie; сам токен и CSRF-токен возвращаются клиенту один раз.
 */
export async function createSession(account: AdminAccount): Promise<CreatedSession> {
  const token = randomBytes(32).toString('base64url');
  const csrfToken = randomBytes(32).toString('base64url');
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  const sessionId = hashSessionToken(token);

  await db.collection(SESSIONS_COLLECTION).doc(sessionId).set({
    email: account.email,
    passwordVersion: account.passwordVersion,
    csrfToken,
    createdAt: Timestamp.fromMillis(now),
    lastSeenAt: now,
    expiresAt: Timestamp.fromMillis(expiresAt),
  });

  return { token, csrfToken, expiresAt };
}

function unauthenticatedError(): ApiError {
  return new ApiError(401, 'UNAUTHENTICATED', 'Требуется вход в аккаунт администратора.');
}

async function deleteSessionDoc(sessionId: string): Promise<void> {
  await db
    .collection(SESSIONS_COLLECTION)
    .doc(sessionId)
    .delete()
    .catch(() => undefined);
}

/**
 * Проверяет cookie сессии, срок действия, версию пароля и наличие
 * единственной учётной записи. Вызывается на каждом защищённом запросе.
 */
export async function requireSession(req: Request): Promise<AdminSession> {
  const token = extractSessionToken(req);
  if (!token || token.length < 32 || token.length > 128) throw unauthenticatedError();

  const sessionId = hashSessionToken(token);
  const sessionRef = db.collection(SESSIONS_COLLECTION).doc(sessionId);
  const [sessionSnap, account] = await Promise.all([sessionRef.get(), getAdminAccount()]);

  if (!sessionSnap.exists || !account || account.email !== ADMIN_EMAIL) {
    if (sessionSnap.exists) await deleteSessionDoc(sessionId);
    throw unauthenticatedError();
  }

  const data = sessionSnap.data() ?? {};
  const expiresAt = timestampToMillis(data.expiresAt);
  const passwordVersion = Number(data.passwordVersion ?? 0);
  const csrfToken = typeof data.csrfToken === 'string' ? data.csrfToken : '';

  if (
    !expiresAt ||
    expiresAt <= Date.now() ||
    passwordVersion !== account.passwordVersion ||
    data.email !== ADMIN_EMAIL ||
    csrfToken.length < 32
  ) {
    await deleteSessionDoc(sessionId);
    throw unauthenticatedError();
  }

  const lastSeenAt = typeof data.lastSeenAt === 'number' ? data.lastSeenAt : 0;
  if (Date.now() - lastSeenAt > 5 * 60 * 1000) {
    void sessionRef.update({ lastSeenAt: Date.now() }).catch(() => undefined);
  }

  return {
    ...ADMIN_IDENTITY,
    sessionId,
    csrfToken,
    expiresAt,
  };
}

/**
 * Для изменяющих запросов: действующая сессия + совпадение заголовка
 * X-CSRF-Token с токеном, привязанным к этой сессии.
 */
export async function requireSessionAndCsrf(req: Request): Promise<AdminSession> {
  const session = await requireSession(req);
  const headerValue = req.headers.get('x-csrf-token');

  if (!headerValue || !safeEqualText(headerValue, session.csrfToken)) {
    throw new ApiError(
      403,
      'CSRF_INVALID',
      'Проверка безопасности не пройдена. Обновите страницу и попробуйте снова.',
    );
  }
  return session;
}

export function sessionTokenFromRequest(req: Request): string | null {
  return extractSessionToken(req);
}

export async function destroySessionByToken(token: string): Promise<void> {
  if (!token) return;
  await deleteSessionDoc(hashSessionToken(token));
}

/** Отзывает все сессии единственного администратора (после смены пароля). */
export async function revokeAllSessions(): Promise<number> {
  const snapshot = await db
    .collection(SESSIONS_COLLECTION)
    .where('email', '==', ADMIN_EMAIL)
    .get();
  if (snapshot.empty) return 0;

  let deleted = 0;
  for (let index = 0; index < snapshot.docs.length; index += 450) {
    const batch = db.batch();
    for (const doc of snapshot.docs.slice(index, index + 450)) {
      batch.delete(doc.ref);
      deleted += 1;
    }
    await batch.commit();
  }
  return deleted;
}
