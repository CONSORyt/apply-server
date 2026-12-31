import { Timestamp } from 'firebase-admin/firestore';
import {
  isApplicationStatus,
  reviewApplicationSchema,
  type ApplicationStatus,
} from '../../../shared/application';
import { TOTAL_SEATS } from '../../../shared/constants';
import type { AdminIdentity } from '../auth/session';
import { db } from '../firebase';
import { ApiError, invalidArguments, safeErrorForLog } from '../lib/errors';
import { logger } from '../lib/logger';
import { countApplicationsByStatus } from '../lib/stats';
import type { DecisionMailJob } from '../mail/service';
import { autoMailLogId, sendAutoDecisionEmail } from '../triggers/decisionEmail';
import { recomputePublicStatsSafe } from '../triggers/publicStats';

interface PendingAutoMail {
  logId: string;
  job: DecisionMailJob;
}

/**
 * Рассмотрение заявки: смена статуса и/или комментария, контроль 30 мест,
 * синхронизация nicknameLocks, публичной статистики и запись в auditLogs.
 * Вызывается только из admin-API после проверки серверной сессии и CSRF.
 *
 * Побочные эффекты, которые раньше выполняли Firestore-триггеры, происходят
 * здесь: publicStats обновляется в той же транзакции, а письмо о решении
 * отправляется сразу после коммита (идемпотентно, с записью в mailLogs).
 */
export async function reviewApplicationCore(input: unknown, admin: AdminIdentity) {
  const parsed = reviewApplicationSchema.safeParse(input);
  if (!parsed.success) {
    throw invalidArguments(parsed.error);
  }

  const { applicationId, status, moderatorComment, expectedStatus } = parsed.data;
  const applicationRef = db.doc(`applications/${applicationId}`);

  try {
    const seasonRef = db.doc('counters/season');
    const publicStatsRef = db.doc('publicStats/season3');
    const seasonCheck = await seasonRef.get();
    const initialAccepted = seasonCheck.exists ? 0 : await countApplicationsByStatus('accepted');

    const outcome = await db.runTransaction(async (transaction) => {
      const applicationSnap = await transaction.get(applicationRef);
      if (!applicationSnap.exists) {
        throw new ApiError(404, 'not-found', 'Заявка не найдена.');
      }

      const application = applicationSnap.data() ?? {};
      const currentStatus: ApplicationStatus = isApplicationStatus(application.status)
        ? application.status
        : 'pending';

      if (expectedStatus && expectedStatus !== currentStatus) {
        throw new ApiError(
          412,
          'failed-precondition',
          'Заявку уже обработал другой администратор. Обновите страницу.',
          { details: { currentStatus } },
        );
      }

      const nextStatus = status ?? currentStatus;
      const statusChanged = nextStatus !== currentStatus;
      const nextComment =
        moderatorComment !== undefined
          ? moderatorComment
          : typeof application.moderatorComment === 'string'
            ? application.moderatorComment
            : '';

      const nickLockRef = db.doc(`nicknameLocks/${String(application.minecraftNickLower ?? '')}`);
      const [lockSnap, seasonSnap, publicStatsSnap] = await transaction.getAll(
        nickLockRef,
        seasonRef,
        publicStatsRef,
      );

      if (!lockSnap || !seasonSnap || !publicStatsSnap) {
        throw new ApiError(
          500,
          'internal',
          'Не удалось проверить данные заявки. Попробуйте ещё раз.',
        );
      }

      const currentAccepted = seasonSnap.exists
        ? Number(seasonSnap.get('accepted') ?? 0)
        : initialAccepted;

      const wasAccepted = currentStatus === 'accepted';
      const willBeAccepted = nextStatus === 'accepted';
      const delta = Number(willBeAccepted) - Number(wasAccepted);
      const newAccepted = Math.max(0, Math.min(TOTAL_SEATS, currentAccepted + delta));

      if (delta > 0 && currentAccepted >= TOTAL_SEATS) {
        throw new ApiError(
          412,
          'failed-precondition',
          'Все 30 мест уже заняты. Сначала освободите место, изменив статус другой заявки.',
          { details: { reason: 'SEASON_FULL', acceptedCount: currentAccepted } },
        );
      }

      const now = Timestamp.now();
      const update: Record<string, unknown> = {
        moderatorComment: nextComment,
        updatedAt: now,
        lastReviewedAt: now,
        lastReviewedBy: admin.email,
        lastReviewedByName: admin.displayName,
      };

      if (statusChanged) {
        update.status = nextStatus;
        update.statusChangedAt = now;
        update.decidedAt = nextStatus === 'pending' ? null : now;
        update.decidedBy = nextStatus === 'pending' ? null : admin.email;
        update.decidedByName = nextStatus === 'pending' ? null : admin.displayName;
      }

      transaction.update(applicationRef, update);

      if (delta !== 0) {
        transaction.set(
          seasonRef,
          {
            accepted: newAccepted,
            totalSeats: TOTAL_SEATS,
            updatedAt: now,
          },
          { merge: true },
        );
      }

      // Публичная статистика обновляется атомарно вместе с решением
      // (замена Firestore-триггера onApplicationWritten).
      if (publicStatsSnap.exists) {
        transaction.set(
          publicStatsRef,
          {
            season: 3,
            totalSeats: TOTAL_SEATS,
            acceptedCount: newAccepted,
            availableSeats: Math.max(0, TOTAL_SEATS - newAccepted),
            applicationsOpen: newAccepted < TOTAL_SEATS,
            updatedAt: now,
          },
          { merge: true },
        );
      }

      const lock = lockSnap.exists ? (lockSnap.data() ?? {}) : null;
      if (!lock || lock.applicationId === applicationId) {
        transaction.set(
          nickLockRef,
          {
            applicationId,
            applicationNumber: application.applicationNumber ?? null,
            minecraftNick: application.minecraftNick ?? null,
            status: nextStatus,
            rejectedAt: nextStatus === 'rejected' ? now : null,
            acceptedAt: nextStatus === 'accepted' ? now : null,
            updatedAt: now,
          },
          { merge: true },
        );
      }

      transaction.create(db.collection('auditLogs').doc(), {
        applicationId,
        applicationNumber: application.applicationNumber ?? null,
        actorEmail: admin.email,
        actorName: admin.displayName,
        actorRole: admin.role,
        action: statusChanged ? 'status_changed' : 'comment_updated',
        fromStatus: currentStatus,
        toStatus: nextStatus,
        commentChanged: nextComment !== (application.moderatorComment ?? ''),
        createdAt: now,
      });

      const result = {
        ok: true,
        applicationNumber: application.applicationNumber ?? null,
        previousStatus: currentStatus,
        status: nextStatus,
        statusChanged,
        acceptedCount: newAccepted,
      };

      let mailJob: PendingAutoMail | null = null;
      let missingEmail = false;
      if (statusChanged && (nextStatus === 'accepted' || nextStatus === 'rejected')) {
        const email = typeof application.email === 'string' ? application.email : '';
        if (email) {
          mailJob = {
            logId: autoMailLogId(applicationId, nextStatus, now.toMillis()),
            job: {
              applicationId,
              applicationNumber:
                typeof application.applicationNumber === 'string'
                  ? application.applicationNumber
                  : '—',
              minecraftNick:
                typeof application.minecraftNick === 'string' ? application.minecraftNick : '—',
              email,
              status: nextStatus,
              moderatorComment: nextComment,
            },
          };
        } else {
          missingEmail = true;
        }
      }

      return {
        result,
        mailJob,
        missingEmail,
        statsMissing: !publicStatsSnap.exists,
      };
    });

    if (outcome.statsMissing) {
      await recomputePublicStatsSafe();
    }
    if (outcome.missingEmail) {
      logger.error('Decision email skipped: application has no email', { applicationId });
    }
    if (outcome.mailJob) {
      await sendAutoDecisionEmail(outcome.mailJob);
    }

    logger.info('Application reviewed', {
      applicationId,
      actorRole: admin.role,
      statusChanged: outcome.result.statusChanged,
      status: outcome.result.status,
    });

    return outcome.result;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    logger.error('reviewApplication failed', {
      applicationId,
      error: safeErrorForLog(error),
    });
    throw new ApiError(
      500,
      'internal',
      'Не удалось сохранить решение. Попробуйте ещё раз через пару минут.',
    );
  }
}
