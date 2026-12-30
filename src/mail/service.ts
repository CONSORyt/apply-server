import { randomUUID } from 'node:crypto';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import {
  discordInviteUrl,
  getCooldownHours,
  mailFrom,
  mailReplyTo,
  resendApiKey,
  siteUrl,
  telegramInviteUrl,
} from '../config';
import { db } from '../firebase';
import { errorMessage } from '../lib/errors';
import { logger } from '../lib/logger';
import {
  buildDecisionEmail,
  type EmailBrandConfig,
  type RenderedEmail,
} from './templates';

export interface DecisionMailJob {
  applicationId: string;
  applicationNumber: string;
  minecraftNick: string;
  email: string;
  status: 'accepted' | 'rejected';
  moderatorComment: string;
}

export interface SendResult {
  logId: string;
  providerMessageId: string | null;
}

export class MailConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MailConfigurationError';
  }
}

export class MailProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MailProviderError';
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readUrl(value: string, label: string, allowedHosts?: string[]): string {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      throw new Error('unsupported protocol');
    }
    if (allowedHosts) {
      const host = url.hostname.toLowerCase();
      const allowed = allowedHosts.some(
        (candidate) => host === candidate || host.endsWith(`.${candidate}`),
      );
      if (!allowed) throw new Error('unexpected host');
    }
    return url.toString();
  } catch {
    throw new MailConfigurationError(
      `${label} не настроен или содержит некорректный URL. Проверьте переменные окружения сервера.`,
    );
  }
}

export function readEmailBrandConfig(status: 'accepted' | 'rejected'): EmailBrandConfig {
  const site = readUrl(siteUrl.value(), 'SITE_URL').replace(/\/+$/, '');
  const support = mailReplyTo.value().trim();
  if (!EMAIL_RE.test(support)) {
    throw new MailConfigurationError('MAIL_REPLY_TO не настроен или содержит некорректный email.');
  }

  const from = mailFrom.value().trim();
  if (!from.includes('@')) {
    throw new MailConfigurationError('MAIL_FROM не настроен. Укажите подтверждённого отправителя Resend.');
  }

  let discord = '';
  let telegram = '';
  if (status === 'accepted') {
    discord = readUrl(
      discordInviteUrl.value(),
      'DISCORD_INVITE_URL',
      ['discord.gg', 'discord.com', 'discordapp.com'],
    );
    telegram = readUrl(
      telegramInviteUrl.value(),
      'TELEGRAM_INVITE_URL',
      ['t.me', 'telegram.me', 'telegram.org'],
    );
  }

  return {
    siteUrl: site,
    supportEmail: support,
    discordUrl: discord,
    telegramUrl: telegram,
    cooldownHours: getCooldownHours(),
  };
}

async function sendViaResend(input: {
  from: string;
  to: string;
  replyTo: string;
  email: RenderedEmail;
}): Promise<string | null> {
  const apiKey = resendApiKey.value();
  if (!apiKey) {
    throw new MailConfigurationError(
      'RESEND_API_KEY не задан. Добавьте переменную окружения RESEND_API_KEY в настройках Netlify.',
    );
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: input.from,
      to: [input.to],
      reply_to: input.replyTo,
      subject: input.email.subject,
      html: input.email.html,
      text: input.email.text,
    }),
    // Netlify Functions выполняются с ограниченным таймаутом (по умолчанию
    // 10 секунд), поэтому не ждём Resend дольше 5 секунд: при таймауте
    // ошибка успеет записаться в mailLogs, а не оборвётся вместе с функцией.
    signal: AbortSignal.timeout(5_000),
  });

  const bodyText = await response.text();
  if (!response.ok) {
    throw new MailProviderError(
      `Resend API вернул ${response.status}: ${bodyText.slice(0, 500)}`,
    );
  }

  try {
    const parsed = JSON.parse(bodyText) as { id?: string };
    return parsed.id ?? null;
  } catch {
    return null;
  }
}

export function makeManualLogId(applicationId: string, status: string): string {
  return `${applicationId}_${status}_manual_${Date.now()}_${randomUUID().slice(0, 8)}`;
}

export async function reserveMailLog(input: {
  logId: string;
  job: DecisionMailJob;
  trigger: 'auto' | 'manual';
}): Promise<boolean> {
  const logRef = db.doc(`mailLogs/${input.logId}`);
  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(logRef);
    if (snapshot.exists) return false;

    transaction.create(logRef, {
      applicationId: input.job.applicationId,
      applicationNumber: input.job.applicationNumber,
      minecraftNick: input.job.minecraftNick,
      to: input.job.email,
      status: input.job.status,
      state: 'sending',
      attempts: 1,
      provider: 'resend',
      trigger: input.trigger,
      error: null,
      providerMessageId: null,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      sentAt: null,
    });
    return true;
  });
}

export async function deliverDecisionEmail(input: {
  logId: string;
  job: DecisionMailJob;
}): Promise<SendResult> {
  const logRef = db.doc(`mailLogs/${input.logId}`);

  try {
    const brand = readEmailBrandConfig(input.job.status);
    const email = buildDecisionEmail(
      {
        applicationNumber: input.job.applicationNumber,
        minecraftNick: input.job.minecraftNick,
        status: input.job.status,
        moderatorComment: input.job.moderatorComment,
      },
      brand,
    );

    const providerMessageId = await sendViaResend({
      from: mailFrom.value(),
      to: input.job.email,
      replyTo: brand.supportEmail,
      email,
    });

    await logRef.update({
      state: 'sent',
      providerMessageId,
      error: null,
      sentAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    logger.info('Decision email sent', {
      applicationId: input.job.applicationId,
      status: input.job.status,
      logId: input.logId,
    });

    return { logId: input.logId, providerMessageId };
  } catch (error) {
    const message = errorMessage(error).slice(0, 900);
    logger.error('Decision email failed', {
      applicationId: input.job.applicationId,
      status: input.job.status,
      logId: input.logId,
      error: message,
    });

    await logRef
      .update({
        state: 'failed',
        error: message,
        failedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      })
      .catch((updateError: unknown) => {
        logger.error('Failed to persist email error', {
          logId: input.logId,
          error: errorMessage(updateError).slice(0, 500),
        });
      });

    throw error;
  }
}
