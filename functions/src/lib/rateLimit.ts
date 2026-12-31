import { createHash } from 'node:crypto';
import { Timestamp, type DocumentSnapshot } from 'firebase-admin/firestore';
import type { DocumentReference } from 'firebase-admin/firestore';
import { rateLimitSalt } from '../config';

export interface RateLimitEvaluation {
  allowed: boolean;
  count: number;
  limit: number;
  windowStart: Timestamp;
  retryAfter: Date;
  data: {
    count: number;
    limit: number;
    windowStart: Timestamp;
    expiresAt: Timestamp;
    updatedAt: Timestamp;
  };
}

export function hashValue(value: string): string {
  return createHash('sha256').update(`${rateLimitSalt.value()}:${value}`).digest('hex');
}

export function rateLimitRefKey(prefix: 'ip' | 'email', value: string): string {
  return `${prefix}_${hashValue(value)}`;
}

export function evaluateRateLimit(
  snapshot: DocumentSnapshot,
  limit: number,
  windowMs: number,
  now: Timestamp,
): RateLimitEvaluation {
  const currentWindowStart = Timestamp.fromMillis(
    Math.floor(now.toMillis() / windowMs) * windowMs,
  );
  const storedWindowStart = snapshot.exists ? snapshot.get('windowStart') : undefined;
  const sameWindow =
    storedWindowStart instanceof Timestamp &&
    storedWindowStart.toMillis() === currentWindowStart.toMillis();
  const currentCount = sameWindow ? Number(snapshot.get('count') ?? 0) : 0;
  const allowed = currentCount < limit;
  const nextCount = allowed ? currentCount + 1 : currentCount;
  const retryAfter = new Date(currentWindowStart.toMillis() + windowMs);

  return {
    allowed,
    count: currentCount,
    limit,
    windowStart: currentWindowStart,
    retryAfter,
    data: {
      count: nextCount,
      limit,
      windowStart: currentWindowStart,
      // TTL для автоматической очистки документа (настройте TTL в Firestore).
      expiresAt: Timestamp.fromMillis(currentWindowStart.toMillis() + windowMs * 2),
      updatedAt: now,
    },
  };
}

export function writeRateLimit(
  reference: DocumentReference,
  evaluation: RateLimitEvaluation,
): { reference: DocumentReference; data: RateLimitEvaluation['data'] } {
  return { reference, data: evaluation.data };
}
