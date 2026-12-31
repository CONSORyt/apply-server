import { z } from 'zod';
import type { AdminIdentity } from '../auth/session';
import { db } from '../firebase';
import { ApiError, invalidArguments, safeErrorForLog } from '../lib/errors';
import { logger } from '../lib/logger';
import {
  deliverDecisionEmail,
  makeManualLogId,
  reserveMailLog,
  type DecisionMailJob,
} from './service';

const applicationIdSchema = z.string().trim().min(1).max(128);

/**
 * Ручная повторная отправка письма о решении. Доступна только из admin-API
 * после проверки серверной сессии и CSRF.
 */
export async function resendNotificationCore(applicationIdInput: unknown, admin: AdminIdentity) {
  const parsed = applicationIdSchema.safeParse(applicationIdInput);
  if (!parsed.success) throw invalidArguments(parsed.error);

  const applicationId = parsed.data;
  const snapshot = await db.doc(`applications/${applicationId}`).get();
  if (!snapshot.exists) {
    throw new ApiError(404, 'not-found', 'Заявка не найдена.');
  }

  const application = snapshot.data() ?? {};
  const status = application.status;
  if (status !== 'accepted' && status !== 'rejected') {
    throw new ApiError(
      412,
      'failed-precondition',
      'Письмо можно отправить только для принятой или отклонённой заявки.',
    );
  }

  const email = typeof application.email === 'string' ? application.email : '';
  if (!email) {
    throw new ApiError(412, 'failed-precondition', 'В заявке не указан email.');
  }

  const job: DecisionMailJob = {
    applicationId,
    applicationNumber:
      typeof application.applicationNumber === 'string' ? application.applicationNumber : '—',
    minecraftNick: typeof application.minecraftNick === 'string' ? application.minecraftNick : '—',
    email,
    status,
    moderatorComment:
      typeof application.moderatorComment === 'string' ? application.moderatorComment : '',
  };

  const logId = makeManualLogId(applicationId, status);

  try {
    await reserveMailLog({ logId, job, trigger: 'manual' });
    const result = await deliverDecisionEmail({ logId, job });
    logger.info('Manual email resend complete', {
      applicationId,
      actorRole: admin.role,
      logId,
    });
    return { ok: true, logId: result.logId };
  } catch (error) {
    logger.error('Manual email resend failed', {
      applicationId,
      actorRole: admin.role,
      logId,
      error: safeErrorForLog(error),
    });
    throw new ApiError(
      500,
      'internal',
      `Не удалось отправить письмо: ${error instanceof Error ? error.message.slice(0, 300) : 'неизвестная ошибка'}`,
      { details: { logId } },
    );
  }
}
