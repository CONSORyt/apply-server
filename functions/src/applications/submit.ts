import { Timestamp } from 'firebase-admin/firestore';
import {
  applicationPayloadSchema,
  formatApplicationNumber,
  normalizeNick,
} from '../../../shared/application';
import {
  APPLICATIONS_PER_DAY_PER_EMAIL,
  APPLICATIONS_PER_HOUR_PER_IP,
  TOTAL_SEATS,
} from '../../../shared/constants';
import { getCooldownMs, getCooldownHours } from '../config';
import { db } from '../firebase';
import { ApiError, invalidArguments, safeErrorForLog } from '../lib/errors';
import { logger } from '../lib/logger';
import { evaluateRateLimit, rateLimitRefKey } from '../lib/rateLimit';
import { countApplicationsByStatus, countAllApplications } from '../lib/stats';
import { recomputePublicStatsSafe } from '../triggers/publicStats';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export interface SubmitApplicationResult {
  ok: true;
  duplicate: boolean;
  applicationId: string;
  applicationNumber: string;
}

/**
 * Создание публичной заявки. Вызывается из Netlify Function POST /api/applications.
 * Все проверки и запись выполняются в одной транзакции Firestore; публичная
 * статистика обновляется в той же транзакции (или пересчитывается fallback'ом).
 */
export async function submitApplicationCore(
  input: unknown,
  ip: string,
): Promise<SubmitApplicationResult> {
  const parsed = applicationPayloadSchema.safeParse(input);
  if (!parsed.success) {
    throw invalidArguments(parsed.error);
  }

  const data = parsed.data;
  const now = Timestamp.now();
  const cooldownHours = getCooldownHours();
  const cooldownMs = getCooldownMs();
  const nickLower = normalizeNick(data.minecraftNick);

  if (data.honeypot.length > 0) {
    throw new ApiError(400, 'invalid-argument', 'Проверка не пройдена. Обновите страницу.');
  }

  const ipRef = db.doc(`rateLimits/${rateLimitRefKey('ip', ip)}`);
  const emailRef = db.doc(`rateLimits/${rateLimitRefKey('email', data.email)}`);
  const submissionRef = db.doc(`submissionLocks/${data.submissionId}`);
  const nickRef = db.doc(`nicknameLocks/${nickLower}`);
  const sequenceRef = db.doc('counters/applications');
  const seasonRef = db.doc('counters/season');
  const publicStatsRef = db.doc('publicStats/season3');
  const applicationRef = db.collection('applications').doc();

  try {
    // Начальные значения нужны только если служебные документы ещё не созданы.
    const [sequenceCheck, seasonCheck] = await Promise.all([
      sequenceRef.get(),
      seasonRef.get(),
    ]);
    const initialSequence = sequenceCheck.exists ? 0 : await countAllApplications();
    const initialAccepted = seasonCheck.exists
      ? 0
      : await countApplicationsByStatus('accepted');

    const outcome = await db.runTransaction(async (transaction) => {
      const [
        submissionSnap,
        nickSnap,
        ipSnap,
        emailSnap,
        sequenceSnap,
        seasonSnap,
        publicStatsSnap,
      ] = await transaction.getAll(
        submissionRef,
        nickRef,
        ipRef,
        emailRef,
        sequenceRef,
        seasonRef,
        publicStatsRef,
      );

      if (
        !submissionSnap ||
        !nickSnap ||
        !ipSnap ||
        !emailSnap ||
        !sequenceSnap ||
        !seasonSnap ||
        !publicStatsSnap
      ) {
        throw new ApiError(
          500,
          'internal',
          'Не удалось проверить данные заявки. Попробуйте ещё раз.',
        );
      }

      // Идемпотентность: повторный вызов с тем же submissionId не создаёт дубль.
      if (submissionSnap.exists) {
        return {
          response: {
            ok: true as const,
            duplicate: true,
            applicationId: String(submissionSnap.get('applicationId') ?? ''),
            applicationNumber: String(submissionSnap.get('applicationNumber') ?? ''),
          },
          needsStatsRecompute: false,
        };
      }

      const ipLimit = evaluateRateLimit(ipSnap, APPLICATIONS_PER_HOUR_PER_IP, HOUR_MS, now);
      if (!ipLimit.allowed) {
        throw new ApiError(
          429,
          'resource-exhausted',
          'Слишком много попыток отправки. Попробуйте позже.',
          {
            details: {
              reason: 'RATE_LIMITED_IP',
              retryAfter: ipLimit.retryAfter.toISOString(),
            },
          },
        );
      }

      const emailLimit = evaluateRateLimit(
        emailSnap,
        APPLICATIONS_PER_DAY_PER_EMAIL,
        DAY_MS,
        now,
      );
      if (!emailLimit.allowed) {
        throw new ApiError(
          429,
          'resource-exhausted',
          'С этой почты уже отправляли заявку. Повторите попытку позже.',
          {
            details: {
              reason: 'RATE_LIMITED_EMAIL',
              retryAfter: emailLimit.retryAfter.toISOString(),
            },
          },
        );
      }

      const acceptedNow = seasonSnap.exists
        ? Number(seasonSnap.get('accepted') ?? 0)
        : initialAccepted;
      if (acceptedNow >= TOTAL_SEATS) {
        throw new ApiError(
          429,
          'resource-exhausted',
          'Все 30 мест сезона уже заняты. Приём заявок закрыт.',
          { details: { reason: 'SEASON_FULL' } },
        );
      }

      if (nickSnap.exists) {
        const lock = nickSnap.data() ?? {};
        const existingNumber =
          typeof lock.applicationNumber === 'string' ? lock.applicationNumber : null;

        if (lock.status === 'pending' || lock.status === 'accepted') {
          const accepted = lock.status === 'accepted';
          throw new ApiError(
            409,
            'already-exists',
            accepted
              ? 'Игрок с этим Minecraft-ником уже принят в сезон.'
              : 'Заявка с этим Minecraft-ником уже находится на рассмотрении.',
            {
              details: {
                reason: accepted ? 'NICK_ACCEPTED' : 'NICK_PENDING',
                applicationNumber: existingNumber,
              },
            },
          );
        }

        if (lock.status === 'rejected') {
          const rejectedAt =
            lock.rejectedAt instanceof Timestamp ? lock.rejectedAt.toMillis() : 0;
          const availableAt = rejectedAt + cooldownMs;
          if (now.toMillis() < availableAt) {
            throw new ApiError(
              412,
              'failed-precondition',
              `Повторная заявка с этим ником будет доступна после ${new Date(
                availableAt,
              ).toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })} (МСК).`,
              {
                details: {
                  reason: 'RESUBMIT_COOLDOWN',
                  retryAfter: new Date(availableAt).toISOString(),
                  cooldownHours,
                  applicationNumber: existingNumber,
                },
              },
            );
          }
        }
      }

      const sequence = sequenceSnap.exists
        ? Number(sequenceSnap.get('value') ?? 0) + 1
        : initialSequence + 1;
      const applicationNumber = formatApplicationNumber(sequence);

      transaction.set(sequenceRef, {
        value: sequence,
        updatedAt: now,
      });

      transaction.create(applicationRef, {
        applicationNumber,
        minecraftNick: data.minecraftNick,
        minecraftNickLower: nickLower,
        age: data.age,
        email: data.email,
        emailLower: data.email,
        discord: data.discord,
        timezone: data.timezone,
        experience: data.experience,
        weeklyHours: data.weeklyHours,
        channelUrl: data.channelUrl,
        subscribers: data.subscribers,
        platformActivity: data.platformActivity,
        motivation: data.motivation,
        about: data.about,
        rulesAccepted: data.rulesAccepted,
        status: 'pending',
        moderatorComment: '',
        createdAt: now,
        updatedAt: now,
        statusChangedAt: null,
        decidedAt: null,
        decidedBy: null,
        decidedByName: null,
        source: 'website',
        schemaVersion: 1,
      });

      transaction.set(nickRef, {
        applicationId: applicationRef.id,
        applicationNumber,
        minecraftNick: data.minecraftNick,
        status: 'pending',
        rejectedAt: null,
        acceptedAt: null,
        updatedAt: now,
      });

      transaction.create(submissionRef, {
        applicationId: applicationRef.id,
        applicationNumber,
        createdAt: now,
      });

      transaction.set(ipRef, ipLimit.data);
      transaction.set(emailRef, emailLimit.data);

      // Публичный счётчик мест не увеличивается: новая заявка ещё не принята,
      // но общее число заявок обновляется здесь же, без Firestore-триггера.
      const storedTotal = Number(publicStatsSnap.get('totalApplications'));
      const statsTotalKnown =
        publicStatsSnap.exists && Number.isFinite(storedTotal) && storedTotal >= 0;
      if (statsTotalKnown) {
        transaction.set(
          publicStatsRef,
          {
            season: 3,
            totalSeats: TOTAL_SEATS,
            acceptedCount: Math.min(TOTAL_SEATS, Math.max(0, acceptedNow)),
            availableSeats: Math.max(0, TOTAL_SEATS - acceptedNow),
            applicationsOpen: acceptedNow < TOTAL_SEATS,
            totalApplications: Math.floor(storedTotal) + 1,
            updatedAt: now,
          },
          { merge: true },
        );
      }

      return {
        response: {
          ok: true as const,
          duplicate: false,
          applicationId: applicationRef.id,
          applicationNumber,
        },
        needsStatsRecompute: !statsTotalKnown,
      };
    });

    if (outcome.needsStatsRecompute) {
      // Документ publicStats отсутствовал или был повреждён — безопасно
      // пересчитываем его после коммита, не отменяя уже созданную заявку.
      await recomputePublicStatsSafe();
    }

    if (!outcome.response.duplicate) {
      logger.info('Application created', {
        applicationId: outcome.response.applicationId,
        applicationNumber: outcome.response.applicationNumber,
        // Никакого email/ника в логах: только служебные идентификаторы.
      });
    }

    return outcome.response;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    logger.error('submitApplication failed', { error: safeErrorForLog(error) });
    throw new ApiError(
      500,
      'internal',
      'Не удалось сохранить заявку. Попробуйте ещё раз через пару минут.',
    );
  }
}
