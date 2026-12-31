/**
 * Разбор серверных учётных данных Firebase Admin SDK из переменных окружения.
 * Не логирует и не возвращает содержимое ключа наружу.
 */
export interface ServiceAccountJson {
  type?: string;
  project_id?: string;
  private_key?: string;
  client_email?: string;
  [key: string]: unknown;
}

export type EnvMap = Record<string, string | undefined>;

function parseJsonAccount(raw: string, source: string): ServiceAccountJson {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(
      `${source}: некорректный JSON сервисного аккаунта. Проверьте переменную окружения.`,
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`${source}: ожидается JSON-объект сервисного аккаунта.`);
  }

  const account = parsed as ServiceAccountJson;
  if (typeof account.client_email !== 'string' || typeof account.private_key !== 'string') {
    throw new Error(`${source}: отсутствуют client_email или private_key.`);
  }

  // В некоторых способах вставки ключ приходит с экранированными \n.
  account.private_key = account.private_key.replace(/\\n/g, '\n');
  return account;
}

/**
 * Поддерживаются два формата:
 *  - FIREBASE_SERVICE_ACCOUNT_JSON — JSON сервисного аккаунта одной строкой;
 *  - FIREBASE_SERVICE_ACCOUNT_BASE64 — тот же JSON в base64 (удобно для Netlify).
 * Приоритет у JSON-переменной.
 */
export function parseFirebaseServiceAccount(env: EnvMap): ServiceAccountJson | null {
  const json = env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (json) return parseJsonAccount(json, 'FIREBASE_SERVICE_ACCOUNT_JSON');

  const base64 = env.FIREBASE_SERVICE_ACCOUNT_BASE64?.trim();
  if (base64) {
    let decoded: string;
    try {
      decoded = Buffer.from(base64, 'base64').toString('utf8').trim();
    } catch {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_BASE64: не удалось декодировать base64.');
    }
    if (!decoded) {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_BASE64: пустое значение.');
    }
    return parseJsonAccount(decoded, 'FIREBASE_SERVICE_ACCOUNT_BASE64');
  }

  return null;
}
