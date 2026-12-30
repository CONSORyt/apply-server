import type { ApplicationPayload, ReviewApplicationPayload } from '@shared/application';
import type { AdminProfile, ApplicationRecord, MailLogRecord } from '@/types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

export interface SubmitApplicationResult {
  ok: boolean;
  duplicate: boolean;
  applicationId: string;
  applicationNumber: string;
}

export interface ReviewApplicationResult {
  ok: boolean;
  applicationNumber: string | null;
  previousStatus: 'pending' | 'accepted' | 'rejected';
  status: 'pending' | 'accepted' | 'rejected';
  statusChanged: boolean;
  acceptedCount: number;
}

export interface ResendNotificationResult {
  ok: boolean;
  logId: string;
}

export interface AdminSessionResponse {
  authenticated: boolean;
  admin?: AdminProfile;
  csrfToken?: string;
  expiresAt?: string;
}

export interface ChangePasswordResult {
  ok: boolean;
  reauthRequired: boolean;
  sessionsRevoked: number;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * CSRF-токен хранится только в памяти вкладки. Он привязан к серверной
 * сессии и отправляется в заголовке X-CSRF-Token при каждом POST.
 */
let csrfToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setApiCsrfToken(token: string | null): void {
  csrfToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

function defaultHttpMessage(status: number): string {
  if (status === 401) return 'Требуется вход в аккаунт администратора.';
  if (status === 403) return 'Недостаточно прав для этого действия.';
  if (status === 404) return 'Запрос не найден.';
  if (status === 429) return 'Слишком много попыток. Попробуйте позже.';
  if (status >= 500) return 'Сервер временно недоступен. Попробуйте ещё раз.';
  return 'Не удалось выполнить запрос. Попробуйте ещё раз.';
}

async function apiFetch<T>(
  path: string,
  options: { method?: 'GET' | 'POST'; body?: unknown } = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { Accept: 'application/json' };

  let body: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  if (method !== 'GET') {
    if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers,
      body,
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Нет соединения с сервером. Проверьте интернет и попробуйте ещё раз.',
    );
  }

  let payload: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const raw =
      payload && typeof payload === 'object' && 'error' in payload
        ? (payload as { error?: { code?: unknown; message?: unknown; details?: unknown } }).error
        : undefined;
    const code = typeof raw?.code === 'string' ? raw.code : `http_${response.status}`;
    const message =
      typeof raw?.message === 'string' && raw.message
        ? raw.message
        : defaultHttpMessage(response.status);
    const details =
      raw?.details && typeof raw.details === 'object' && !Array.isArray(raw.details)
        ? (raw.details as Record<string, unknown>)
        : undefined;

    if (response.status === 401 && path.startsWith('/admin') && unauthorizedHandler) {
      unauthorizedHandler();
    }
    throw new ApiError(response.status, code, message, details);
  }

  return payload as T;
}

// ── Публичная форма (same-origin Netlify Function: POST /api/applications) ──

export async function submitApplication(
  payload: ApplicationPayload,
): Promise<SubmitApplicationResult> {
  return apiFetch<SubmitApplicationResult>('/applications', {
    method: 'POST',
    body: payload,
  });
}

// ── Админ-аутентификация (собственный серверный API) ────────────────────────

export async function fetchAdminSession(): Promise<AdminSessionResponse> {
  const session = await apiFetch<AdminSessionResponse>('/auth/session');
  setApiCsrfToken(session.authenticated && session.csrfToken ? session.csrfToken : null);
  return session;
}

export async function loginAdmin(
  email: string,
  password: string,
): Promise<{ admin: AdminProfile; expiresAt: string }> {
  const result = await apiFetch<{
    ok: boolean;
    admin: AdminProfile;
    csrfToken: string;
    expiresAt: string;
  }>('/auth/login', { method: 'POST', body: { email, password } });
  setApiCsrfToken(result.csrfToken);
  return { admin: result.admin, expiresAt: result.expiresAt };
}

export async function logoutAdmin(): Promise<void> {
  await apiFetch<{ ok: boolean }>('/auth/logout', { method: 'POST', body: {} });
  // Токен сбрасываем только после успешного ответа сервера: если запрос не
  // дошёл, сессия ещё жива и CSRF-токен нужен для повторной попытки.
  setApiCsrfToken(null);
}

export async function changeAdminPassword(
  currentPassword: string,
  newPassword: string,
): Promise<ChangePasswordResult> {
  const result = await apiFetch<ChangePasswordResult>('/auth/change-password', {
    method: 'POST',
    body: { currentPassword, newPassword },
  });
  // Сервер уже отозвал все сессии и очистил cookie — убираем CSRF-токен из памяти.
  setApiCsrfToken(null);
  return result;
}

// ── Защищённые админские операции (cookie-сессия + CSRF) ────────────────────

export async function listApplications(): Promise<ApplicationRecord[]> {
  const result = await apiFetch<{ ok: boolean; applications: ApplicationRecord[] }>(
    '/admin/applications',
  );
  return result.applications;
}

export async function listMailLogs(applicationId: string): Promise<MailLogRecord[]> {
  const result = await apiFetch<{ ok: boolean; logs: MailLogRecord[] }>(
    `/admin/applications/${encodeURIComponent(applicationId)}/mail-logs`,
  );
  return result.logs;
}

export async function reviewApplication(
  payload: ReviewApplicationPayload,
): Promise<ReviewApplicationResult> {
  const { applicationId, ...body } = payload;
  return apiFetch<ReviewApplicationResult>(
    `/admin/applications/${encodeURIComponent(applicationId)}/review`,
    { method: 'POST', body },
  );
}

export async function resendNotification(applicationId: string): Promise<ResendNotificationResult> {
  return apiFetch<ResendNotificationResult>(
    `/admin/applications/${encodeURIComponent(applicationId)}/resend`,
    { method: 'POST', body: {} },
  );
}

export async function refreshPublicStats(): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>('/admin/stats/refresh', { method: 'POST', body: {} });
}
