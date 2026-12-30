import { Timestamp } from 'firebase-admin/firestore';
import { db } from '../firebase';
import { hashValue } from '../lib/rateLimit';
import { ApiError } from '../http/api';
import { LOGIN_LIMITS_COLLECTION, LOGIN_MAX_FAILURES, LOGIN_WINDOW_MS } from './config';

interface LimitState {
  failures: number;
  windowStart: number;
  lockedUntil: number;
}

function readState(data: Record<string, unknown> | undefined, now: number): LimitState {
  if (!data) return { failures: 0, windowStart: now, lockedUntil: 0 };

  const rawFailures = Number(data.failures ?? 0);
  const failures = Number.isFinite(rawFailures) && rawFailures > 0 ? Math.floor(rawFailures) : 0;
  const rawWindowStart = Number(data.windowStart ?? 0);
  const windowStart = Number.isFinite(rawWindowStart) && rawWindowStart > 0 ? rawWindowStart : now;
  let lockedUntil = Number(data.lockedUntil ?? 0);
  if (!Number.isFinite(lockedUntil) || lockedUntil < 0) lockedUntil = 0;

  // Если окно истекло — начинаем считать заново.
  if (now - windowStart >= LOGIN_WINDOW_MS && lockedUntil <= now) {
    return { failures: 0, windowStart: now, lockedUntil: 0 };
  }
  if (failures >= LOGIN_MAX_FAILURES && lockedUntil === 0) {
    lockedUntil = windowStart + LOGIN_WINDOW_MS;
  }
  return { failures, windowStart, lockedUntil };
}

function limitKeys(ip: string, email: string): [string, string] {
  return [`ip_${hashValue(ip)}`, `account_${hashValue(email.trim().toLowerCase())}`];
}

function limitRef(key: string) {
  return db.collection(LOGIN_LIMITS_COLLECTION).doc(key);
}

/**
 * Проверяет, не заблокированы ли попытки входа для пары IP + email.
 * Бросает 429 с Retry-After, не раскрывая, какой именно лимит сработал.
 */
export async function assertLoginAllowed(ip: string, email: string): Promise<void> {
  const now = Date.now();
  const keys = limitKeys(ip, email);
  const [ipSnap, accountSnap] = await Promise.all([
    limitRef(keys[0]).get(),
    limitRef(keys[1]).get(),
  ]);

  const states = [ipSnap, accountSnap].map((snap) =>
    readState(snap.exists ? snap.data() : undefined, now),
  );
  const lockedUntil = Math.max(...states.map((state) => state.lockedUntil));
  if (lockedUntil > now) {
    const retryAfterSeconds = Math.max(1, Math.ceil((lockedUntil - now) / 1000));
    throw new ApiError(429, 'TOO_MANY_ATTEMPTS', 'Слишком много попыток входа. Попробуйте позже.', {
      details: {
        retryAfter: new Date(lockedUntil).toISOString(),
        retryAfterSeconds,
      },
      headers: { 'Retry-After': String(retryAfterSeconds) },
    });
  }
}

/**
 * Атомарно увеличивает счётчик неудачных попыток для IP и email.
 * После LOGIN_MAX_FAILURES попыток вход блокируется до конца 15-минутного окна.
 */
export async function recordLoginFailure(ip: string, email: string): Promise<void> {
  const keys = limitKeys(ip, email);
  const refs = keys.map(limitRef);
  const now = Date.now();

  await db.runTransaction(async (transaction) => {
    const snapshots = await transaction.getAll(refs[0]!, refs[1]!);
    for (let index = 0; index < refs.length; index += 1) {
      const snapshot = snapshots[index];
      if (!snapshot) continue;
      const state = readState(snapshot.exists ? snapshot.data() : undefined, now);
      const failures = state.failures + 1;
      const lockedUntil =
        failures >= LOGIN_MAX_FAILURES ? state.windowStart + LOGIN_WINDOW_MS : state.lockedUntil;
      const expiresAtMillis = Math.max(lockedUntil, state.windowStart + LOGIN_WINDOW_MS) + LOGIN_WINDOW_MS;

      transaction.set(
        refs[index]!,
        {
          failures,
          windowStart: state.windowStart,
          lockedUntil,
          updatedAt: Timestamp.fromMillis(now),
          // TTL для автоматической очистки (настройте TTL в Firestore).
          expiresAt: Timestamp.fromMillis(expiresAtMillis),
        },
        { merge: true },
      );
    }
  });
}

export async function clearLoginFailures(ip: string, email: string): Promise<void> {
  const keys = limitKeys(ip, email);
  await Promise.all(keys.map((key) => limitRef(key).delete()));
}
