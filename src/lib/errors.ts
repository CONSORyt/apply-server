import { ZodError } from 'zod';

export interface FieldErrors {
  [field: string]: string;
}

export interface ApiErrorOptions {
  details?: Record<string, unknown>;
  headers?: Record<string, string>;
}

/**
 * Ошибка прикладного уровня. Используется и в HTTP-API Netlify Functions,
 * и в общей бизнес-логике (заявки, письма, аутентификация).
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;
  readonly headers?: Record<string, string>;

  constructor(status: number, code: string, message: string, options?: ApiErrorOptions) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = options?.details;
    this.headers = options?.headers;
  }
}

export function firstZodError(error: ZodError): string {
  const issue = error.issues[0];
  return issue?.message ?? 'Проверьте заполнение формы';
}

export function zodFieldErrors(error: ZodError): FieldErrors {
  const result: FieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path.join('.') || 'form';
    if (!result[field]) result[field] = issue.message;
  }
  return result;
}

/** Ошибка валидации админ-API (исторический код INVALID_ARGUMENT). */
export function validationError(error: ZodError): ApiError {
  return new ApiError(400, 'INVALID_ARGUMENT', firstZodError(error), {
    details: { fieldErrors: zodFieldErrors(error) },
  });
}

/** Ошибка валидации публичной формы (код совместим с прежним callable). */
export function invalidArguments(error: ZodError): ApiError {
  return new ApiError(400, 'invalid-argument', firstZodError(error), {
    details: { fieldErrors: zodFieldErrors(error) },
  });
}

export function internalError(
  message = 'Внутренняя ошибка сервера. Попробуйте ещё раз.',
): ApiError {
  return new ApiError(500, 'internal', message);
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'Неизвестная ошибка';
}

export function safeErrorForLog(error: unknown): string {
  return errorMessage(error).slice(0, 800);
}
