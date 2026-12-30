import { Timestamp } from 'firebase-admin/firestore';
import { changePasswordSchema, loginSchema } from '../../../shared/auth';
import { db } from '../firebase';
import { ApiError, validationError } from '../lib/errors';
import { logger } from '../lib/logger';
import { hashValue } from '../lib/rateLimit';
import { ACCOUNT_DOC_PATH, ADMIN_DISPLAY_NAME, ADMIN_EMAIL } from './config';
import { burnPasswordCheck, hashPassword, verifyPassword } from './password';
import { assertLoginAllowed, clearLoginFailures, recordLoginFailure } from './rateLimit';
import {
  ADMIN_IDENTITY,
  createSession,
  getAdminAccount,
  normalizeEmail,
  parseAccountData,
  revokeAllSessions,
  type AdminIdentity,
} from './session';

export interface LoginResult {
  admin: AdminIdentity;
  token: string;
  csrfToken: string;
  expiresAt: number;
}

export interface ChangePasswordResult {
  ok: true;
  reauthRequired: true;
  sessionsRevoked: number;
}

function logAuthEvent(action: string, details: Record<string, unknown>): void {
  logger.info('Admin auth event', { action, ...details });
}

/** Аудит пишется только для успешных действий; ошибка аудита не ломает вход. */
export async function writeAuthAudit(action: string, extra?: Record<string, unknown>): Promise<void> {
  try {
    await db.collection('auditLogs').add({
      action,
      actorEmail: ADMIN_EMAIL,
      actorName: ADMIN_DISPLAY_NAME,
      createdAt: Timestamp.now(),
      ...extra,
    });
  } catch (error) {
    logger.error('Failed to write auth audit log', {
      action,
      error: error instanceof Error ? error.message.slice(0, 300) : 'unknown',
    });
  }
}

function ipLogTag(ip: string): string {
  return hashValue(ip).slice(0, 12);
}

/**
 * Серверная проверка единственного администратора.
 * - другой email всегда получает тот же 401, что и неверный пароль;
 * - scrypt выполняется даже для чужого email (выравнивание времени);
 * - неудачные попытки ограничиваются по IP и email.
 */
export async function loginAdmin(rawInput: unknown, ip: string): Promise<LoginResult> {
  const parsed = loginSchema.safeParse(rawInput);
  if (!parsed.success) throw validationError(parsed.error);

  const email = normalizeEmail(parsed.data.email);
  const password = parsed.data.password;

  await assertLoginAllowed(ip, email);

  const account = await getAdminAccount();
  const isSingleAdminEmail = email === ADMIN_EMAIL;
  const emailMatches = Boolean(account) && isSingleAdminEmail && account?.email === ADMIN_EMAIL;

  let passwordMatches = false;
  if (account) {
    // Проверяем хеш в любом случае, чтобы не раскрывать существование аккаунта по времени.
    passwordMatches = await verifyPassword(password, account.passwordHash);
  } else {
    await burnPasswordCheck(password);
  }

  if (!emailMatches || !passwordMatches || !account) {
    await recordLoginFailure(ip, email);
    logger.warn('Admin login rejected', {
      reason: !account ? 'account_not_initialized' : !emailMatches ? 'email_mismatch' : 'bad_password',
      ip: ipLogTag(ip),
    });
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Неверный email или пароль.');
  }

  await clearLoginFailures(ip, email);
  const session = await createSession(account);
  await writeAuthAudit('auth.login_succeeded');
  logAuthEvent('login_succeeded', { ip: ipLogTag(ip) });

  return {
    admin: ADMIN_IDENTITY,
    token: session.token,
    csrfToken: session.csrfToken,
    expiresAt: session.expiresAt,
  };
}

/**
 * Смена пароля из админ-панели. Требует текущий пароль, хеширует новый
 * scrypt, увеличивает passwordVersion и отзывает ВСЕ сессии.
 */
export async function changeAdminPassword(
  rawInput: unknown,
  ip: string,
): Promise<ChangePasswordResult> {
  const parsed = changePasswordSchema.safeParse(rawInput);
  if (!parsed.success) throw validationError(parsed.error);

  const { currentPassword, newPassword } = parsed.data;
  await assertLoginAllowed(ip, ADMIN_EMAIL);

  const account = await getAdminAccount();
  if (!account) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Требуется вход в аккаунт администратора.');
  }

  const currentMatches = await verifyPassword(currentPassword, account.passwordHash);
  if (!currentMatches) {
    await recordLoginFailure(ip, ADMIN_EMAIL);
    logger.warn('Admin password change rejected', {
      reason: 'bad_current_password',
      ip: ipLogTag(ip),
    });
    throw new ApiError(400, 'INVALID_CURRENT_PASSWORD', 'Неверный текущий пароль.');
  }

  const nextHash = await hashPassword(newPassword);
  const now = Timestamp.now();
  const accountRef = db.doc(ACCOUNT_DOC_PATH);

  try {
    await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(accountRef);
      const current = parseAccountData(snapshot.exists ? snapshot.data() : undefined);
      if (!current || current.passwordVersion !== account.passwordVersion) {
        throw new ApiError(
          409,
          'CONFLICT',
          'Пароль уже был изменён в другой сессии. Войдите заново.',
        );
      }
      transaction.update(accountRef, {
        email: ADMIN_EMAIL,
        passwordHash: nextHash,
        passwordVersion: current.passwordVersion + 1,
        passwordChangedAt: now,
        updatedAt: now,
      });
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    logger.error('Admin password update failed', {
      error: error instanceof Error ? error.message.slice(0, 300) : 'unknown',
    });
    throw new ApiError(500, 'INTERNAL', 'Не удалось изменить пароль. Попробуйте ещё раз.');
  }

  const sessionsRevoked = await revokeAllSessions();
  await clearLoginFailures(ip, ADMIN_EMAIL);
  await writeAuthAudit('auth.password_changed', { sessionsRevoked });
  logAuthEvent('password_changed', { sessionsRevoked, ip: ipLogTag(ip) });

  return { ok: true, reauthRequired: true, sessionsRevoked };
}
