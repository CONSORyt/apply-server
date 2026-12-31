import { errorMessage } from '../lib/errors';
import { logger } from '../lib/logger';
import {
  deliverDecisionEmail,
  reserveMailLog,
  type DecisionMailJob,
} from '../mail/service';

/**
 * Детерминированный ID журнала письма: applicationId_status_statusChangedAtMillis.
 * Гарантирует ровно одну автоматическую отправку на факт смены статуса.
 */
export function autoMailLogId(
  applicationId: string,
  status: 'accepted' | 'rejected',
  statusChangedAtMillis: number,
): string {
  return `${applicationId}_${status}_${statusChangedAtMillis}`;
}

/**
 * Отправляет письмо о решении сразу после коммита транзакции review
 * (замена Firestore-триггера onApplicationStatusChanged).
 *
 * Ошибки не пробрасываются: решение по заявке уже сохранено, ошибка
 * записывается в mailLogs (state: failed), и администратор может повторить
 * отправку вручную из карточки заявки.
 */
export async function sendAutoDecisionEmail(input: {
  logId: string;
  job: DecisionMailJob;
}): Promise<void> {
  try {
    const reserved = await reserveMailLog({
      logId: input.logId,
      job: input.job,
      trigger: 'auto',
    });
    if (!reserved) {
      logger.info('Decision email already reserved/sent, skipping', {
        applicationId: input.job.applicationId,
        logId: input.logId,
      });
      return;
    }
    await deliverDecisionEmail({ logId: input.logId, job: input.job });
  } catch (error) {
    logger.error('Decision email processing failed', {
      applicationId: input.job.applicationId,
      logId: input.logId,
      error: errorMessage(error).slice(0, 500),
    });
  }
}
