/**
 * Минимальный логгер для Netlify Functions (вместо firebase-functions/logger).
 * В логи не должны попадать пароли, токены, cookie, email, ники и тексты заявок.
 */
type LogMeta = Record<string, unknown> | undefined;

function write(level: 'info' | 'warn' | 'error', message: string, meta?: LogMeta): void {
  if (meta && Object.keys(meta).length > 0) {
    // eslint-disable-next-line no-console
    console[level](`[goldencraft] ${message}`, meta);
  } else {
    // eslint-disable-next-line no-console
    console[level](`[goldencraft] ${message}`);
  }
}

export const logger = {
  info(message: string, meta?: LogMeta): void {
    write('info', message, meta);
  },
  warn(message: string, meta?: LogMeta): void {
    write('warn', message, meta);
  },
  error(message: string, meta?: LogMeta): void {
    write('error', message, meta);
  },
};
