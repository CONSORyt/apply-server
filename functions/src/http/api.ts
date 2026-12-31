import { ZodError } from 'zod';
import {
  ApiError,
  firstZodError,
  safeErrorForLog,
  validationError,
  zodFieldErrors,
} from '../lib/errors';
import { MAX_JSON_BODY_BYTES } from '../auth/config';

export { ApiError, validationError };
export { safeErrorForLog };

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  return new ApiError(500, 'INTERNAL', 'Внутренняя ошибка сервера. Попробуйте ещё раз.');
}

const API_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

export function jsonResponse(
  status: number,
  body: unknown,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = new Headers({
    ...API_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  return new Response(JSON.stringify(body), { status, headers });
}

export function errorResponse(
  error: unknown,
  logContext?: { route?: string; errorForLog?: string },
): Response {
  const apiError = toApiError(error);
  if (apiError.status >= 500) {
    // В лог не попадают пароли, cookie и тела запросов.
    // eslint-disable-next-line no-console
    console.error('[api] request failed', {
      route: logContext?.route ?? 'unknown',
      code: apiError.code,
      error: logContext?.errorForLog ?? apiError.message,
    });
  }
  return jsonResponse(
    apiError.status,
    {
      error: {
        code: apiError.code,
        message: apiError.message,
        ...(apiError.details ? { details: apiError.details } : {}),
      },
    },
    apiError.headers,
  );
}

/**
 * Нормализует путь запроса. Netlify может вызвать функцию как через rewrite
 * /api/*, так и напрямую по /.netlify/functions/api/*.
 */
export function resolveApiPath(request: Pick<Request, 'url'>): string {
  let path: string;
  try {
    path = new URL(request.url, 'http://localhost').pathname;
  } catch {
    path = '/';
  }

  for (const prefix of ['/.netlify/functions/api', '/api', '/adminApi']) {
    if (path === prefix) {
      path = '/';
      break;
    }
    if (path.startsWith(`${prefix}/`)) {
      path = path.slice(prefix.length);
      break;
    }
  }

  path = path.replace(/\/+$/, '');
  return path.startsWith('/') ? path || '/' : `/${path}`;
}

function invalidJsonError(): ApiError {
  return new ApiError(400, 'INVALID_JSON', 'Некорректный JSON в запросе.');
}

/** Читает и валидирует JSON-тело запроса с ограничением размера. */
export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  const contentType = (request.headers.get('content-type') ?? '').toLowerCase();
  if (!contentType.startsWith('application/json')) {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Ожидается Content-Type: application/json.');
  }

  const contentLength = Number(request.headers.get('content-length') ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BODY_BYTES) {
    throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Слишком большой запрос.');
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    throw invalidJsonError();
  }

  if (Buffer.byteLength(rawText, 'utf8') > MAX_JSON_BODY_BYTES) {
    throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Слишком большой запрос.');
  }

  let raw: unknown = {};
  if (rawText.trim()) {
    try {
      raw = JSON.parse(rawText);
    } catch {
      throw invalidJsonError();
    }
  }

  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new ApiError(400, 'INVALID_JSON', 'Тело запроса должно быть JSON-объектом.');
  }
  return raw as Record<string, unknown>;
}

/**
 * IP клиента для rate limit и аудита. В Netlify приоритет у доверенного
 * заголовка x-nf-client-connection-ip, затем context.ip и X-Forwarded-For.
 */
export function requestIp(request: Request, fallbackIp?: string): string {
  const nfIp = request.headers.get('x-nf-client-connection-ip')?.trim();
  if (nfIp) return nfIp;

  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  return fallbackIp?.trim() || 'unknown';
}

export function safeLogError(error: unknown): string {
  return safeErrorForLog(error);
}

/** Ошибка валидации для тестов/совместимости (Zod -> ApiError). */
export function zodErrorToApiError(error: ZodError): ApiError {
  return new ApiError(400, 'INVALID_ARGUMENT', firstZodError(error), {
    details: { fieldErrors: zodFieldErrors(error) },
  });
}
