import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

/**
 * Хеширование пароля администратора через scrypt (memory-hard KDF из
 * стандартной библиотеки Node.js). Формат хеша:
 *   scrypt$N$r$p$<salt base64url>$<derivedKey base64url>
 *
 * Параметры соответствуют рекомендациям OWASP для scrypt:
 * N = 2^17, r = 8, p = 1, keylen = 64, salt = 16 случайных байт.
 * Пароль в открытом виде нигде не сохраняется и не логируется.
 */

const SCRYPT_N = 131_072;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
// 128 * N * r = 128 МиБ; запас для служебных структур scrypt.
const SCRYPT_MAX_MEMORY = 256 * 1024 * 1024;

const MIN_N = 16_384;
const MAX_N = 262_144;
const MIN_KEY_LENGTH = 32;
const MAX_KEY_LENGTH = 128;

const scryptAsync = promisify(scryptCallback) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

function deriveKey(password: string, salt: Buffer, params: { N: number; r: number; p: number }) {
  return scryptAsync(password, salt, KEY_LENGTH, {
    N: params.N,
    r: params.r,
    p: params.p,
    maxmem: SCRYPT_MAX_MEMORY,
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const derived = await deriveKey(password, salt, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return [
    'scrypt',
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    salt.toString('base64url'),
    derived.toString('base64url'),
  ].join('$');
}

interface ParsedHash {
  N: number;
  r: number;
  p: number;
  salt: Buffer;
  derived: Buffer;
}

function parseHash(encoded: string): ParsedHash | null {
  if (typeof encoded !== 'string' || encoded.length > 512) return null;
  const parts = encoded.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return null;

  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) return null;
  if (N < MIN_N || N > MAX_N || N % 2 !== 0) return null;
  if (r !== 8 || p !== 1) return null;

  let salt: Buffer;
  let derived: Buffer;
  try {
    salt = Buffer.from(String(parts[4]), 'base64url');
    derived = Buffer.from(String(parts[5]), 'base64url');
  } catch {
    return null;
  }
  if (salt.length < 16 || salt.length > 64) return null;
  if (derived.length < MIN_KEY_LENGTH || derived.length > MAX_KEY_LENGTH) return null;

  return { N, r, p, salt, derived };
}

/**
 * Проверяет пароль по сохранённому хешу. При повреждённом/некорректном
 * хеше возвращает false, не раскрывая причину вызывающему коду.
 * Сравнение выполняется за постоянное время.
 */
export async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
  const parsed = parseHash(encodedHash);
  if (!parsed) return false;

  try {
    const derived = await scryptAsync(password, parsed.salt, parsed.derived.length, {
      N: parsed.N,
      r: parsed.r,
      p: parsed.p,
      maxmem: SCRYPT_MAX_MEMORY,
    });
    if (derived.length !== parsed.derived.length) return false;
    return timingSafeEqual(derived, parsed.derived);
  } catch {
    return false;
  }
}

/**
 * Сжигает сопоставимое время CPU, когда аккаунт ещё не инициализирован
 * или email не совпал, чтобы не давать таймингового оракула.
 */
export async function burnPasswordCheck(password: string): Promise<void> {
  const salt = randomBytes(SALT_LENGTH);
  try {
    await deriveKey(password, salt, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P });
  } catch {
    // Намеренно игнорируем: это только выравнивание времени ответа.
  }
}
