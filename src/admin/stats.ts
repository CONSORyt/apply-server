import type { AdminIdentity } from '../auth/session';
import { recomputePublicStats } from '../lib/stats';

/** Пересчёт публичной статистики; вызывается из adminApi после проверки сессии. */
export async function refreshPublicStatsCore(_admin: AdminIdentity) {
  const stats = await recomputePublicStats();
  return { ok: true as const, ...stats };
}
