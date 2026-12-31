import { errorMessage } from '../lib/errors';
import { logger } from '../lib/logger';
import { recomputePublicStats } from '../lib/stats';

/**
 * Безопасный пересчёт публичной статистики. Используется как fallback из
 * submit/review, если документ publicStats/season3 отсутствует или повреждён.
 * Ошибка не отменяет уже сохранённую заявку/решение — администратор увидит
 * расхождение и сможет нажать «Пересчитать статистику».
 */
export async function recomputePublicStatsSafe(): Promise<void> {
  try {
    await recomputePublicStats();
  } catch (error) {
    logger.error('recomputePublicStats failed', {
      error: errorMessage(error).slice(0, 500),
    });
  }
}
