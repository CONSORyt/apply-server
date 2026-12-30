import {
  APPLICATION_SITE_URL,
  DEFAULT_RESUBMIT_COOLDOWN_HOURS,
  SUPPORT_EMAIL,
} from '../../shared/constants';

/**
 * Серверная конфигурация Netlify Functions.
 *
 * Все значения читаются из переменных окружения Netlify (в локальной
 * разработке — из окружения процесса / functions/.env* через dev-сервер).
 * Секреты (RESEND_API_KEY, FIREBASE_SERVICE_ACCOUNT_*) никогда не попадают
 * в клиентский бандл и не логируются.
 */
function envParam(name: string, fallback = ''): { value(): string } {
  return {
    value(): string {
      const raw = process.env[name];
      if (typeof raw === 'string' && raw.trim() !== '') return raw.trim();
      return fallback;
    },
  };
}

export const resendApiKey = envParam('RESEND_API_KEY', '');

export const mailFrom = envParam('MAIL_FROM', 'Golden Craft <noreply@goldencraft.fun>');

export const mailReplyTo = envParam('MAIL_REPLY_TO', SUPPORT_EMAIL);

export const siteUrl = envParam('SITE_URL', APPLICATION_SITE_URL);

export const discordInviteUrl = envParam('DISCORD_INVITE_URL', '');

export const telegramInviteUrl = envParam('TELEGRAM_INVITE_URL', '');

export const resubmitCooldownHours = envParam(
  'RESUBMIT_COOLDOWN_HOURS',
  String(DEFAULT_RESUBMIT_COOLDOWN_HOURS),
);

export const rateLimitSalt = envParam('RATE_LIMIT_SALT', 'goldencraft-season3-rate-limit');

export function getCooldownHours(): number {
  const parsed = Number.parseInt(resubmitCooldownHours.value(), 10);
  if (!Number.isFinite(parsed)) return DEFAULT_RESUBMIT_COOLDOWN_HOURS;
  return Math.min(168, Math.max(1, parsed));
}

export function getCooldownMs(): number {
  return getCooldownHours() * 60 * 60 * 1000;
}
