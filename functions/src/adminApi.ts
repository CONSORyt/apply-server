import { listApplicationsForAdmin, listMailLogsForAdmin } from './admin/data';
import { refreshPublicStatsCore } from './admin/stats';
import { reviewApplicationCore } from './applications/review';
import { submitApplicationCore } from './applications/submit';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  destroySessionByToken,
  extractSessionToken,
  requireSession,
  requireSessionAndCsrf,
  sessionTokenFromRequest,
} from './auth/session';
import { changeAdminPassword, loginAdmin, writeAuthAudit } from './auth/service';
import {
  ApiError,
  errorResponse,
  jsonResponse,
  readJsonBody,
  requestIp,
  resolveApiPath,
  safeLogError,
} from './http/api';
import { resendNotificationCore } from './mail/resend';

const DOCUMENT_ID_RE = /^[A-Za-z0-9_-]{1,128}$/;

export interface NetlifyFunctionContext {
  ip?: string;
}

function assertDocumentId(value: string): string {
  if (!DOCUMENT_ID_RE.test(value)) {
    throw new ApiError(400, 'INVALID_ARGUMENT', 'Некорректный идентификатор заявки.');
  }
  return value;
}

function methodNotAllowed(): never {
  throw new ApiError(405, 'METHOD_NOT_ALLOWED', 'Метод не поддерживается.');
}

function decodeSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    throw new ApiError(400, 'INVALID_ARGUMENT', 'Некорректный путь запроса.');
  }
}

async function handleAuthRoutes(
  request: Request,
  method: string,
  path: string,
  clientIp: string,
): Promise<Response | null> {
  if (path === '/auth/login') {
    if (method !== 'POST') methodNotAllowed();
    const body = await readJsonBody(request);
    const result = await loginAdmin(body, clientIp);
    return jsonResponse(
      200,
      {
        ok: true,
        admin: result.admin,
        csrfToken: result.csrfToken,
        expiresAt: new Date(result.expiresAt).toISOString(),
      },
      { 'Set-Cookie': buildSessionCookie(result.token) },
    );
  }

  if (path === '/auth/session') {
    if (method !== 'GET') methodNotAllowed();
    const token = sessionTokenFromRequest(request);
    try {
      const session = await requireSession(request);
      return jsonResponse(200, {
        authenticated: true,
        admin: {
          email: session.email,
          displayName: session.displayName,
          role: session.role,
        },
        csrfToken: session.csrfToken,
        expiresAt: new Date(session.expiresAt).toISOString(),
      });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') {
        return jsonResponse(
          200,
          { authenticated: false },
          token ? { 'Set-Cookie': buildClearSessionCookie() } : undefined,
        );
      }
      throw error;
    }
  }

  if (path === '/auth/logout') {
    if (method !== 'POST') methodNotAllowed();
    const token = extractSessionToken(request);
    if (!token) {
      return jsonResponse(200, { ok: true }, { 'Set-Cookie': buildClearSessionCookie() });
    }
    try {
      await requireSessionAndCsrf(request);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') {
        return jsonResponse(200, { ok: true }, { 'Set-Cookie': buildClearSessionCookie() });
      }
      throw error;
    }
    await destroySessionByToken(token);
    await writeAuthAudit('auth.logout');
    return jsonResponse(200, { ok: true }, { 'Set-Cookie': buildClearSessionCookie() });
  }

  if (path === '/auth/change-password') {
    if (method !== 'POST') methodNotAllowed();
    await requireSessionAndCsrf(request);
    const body = await readJsonBody(request);
    const result = await changeAdminPassword(body, clientIp);
    return jsonResponse(200, result, { 'Set-Cookie': buildClearSessionCookie() });
  }

  return null;
}

async function handleAdminRoutes(
  request: Request,
  method: string,
  path: string,
): Promise<Response> {
  // ВАЖНО: любая операция /admin/* сначала проверяет серверную сессию,
  // а для POST — ещё и CSRF-токен. Никаких данных без действующей сессии.
  const session =
    method === 'GET' || method === 'HEAD'
      ? await requireSession(request)
      : await requireSessionAndCsrf(request);

  if (path === '/admin/applications') {
    if (method !== 'GET') methodNotAllowed();
    const applications = await listApplicationsForAdmin();
    return jsonResponse(200, { ok: true, applications });
  }

  const match = /^\/admin\/applications\/([^/]+)\/(mail-logs|review|resend)$/.exec(path);
  if (match) {
    const applicationId = assertDocumentId(decodeSegment(String(match[1] ?? '')));
    const action = match[2];

    if (action === 'mail-logs') {
      if (method !== 'GET') methodNotAllowed();
      const logs = await listMailLogsForAdmin(applicationId);
      return jsonResponse(200, { ok: true, logs });
    }

    if (action === 'review') {
      if (method !== 'POST') methodNotAllowed();
      const body = await readJsonBody(request);
      const result = await reviewApplicationCore({ ...body, applicationId }, session);
      return jsonResponse(200, result);
    }

    if (action === 'resend') {
      if (method !== 'POST') methodNotAllowed();
      const result = await resendNotificationCore(applicationId, session);
      return jsonResponse(200, result);
    }
  }

  if (path === '/admin/stats/refresh') {
    if (method !== 'POST') methodNotAllowed();
    const result = await refreshPublicStatsCore(session);
    return jsonResponse(200, result);
  }

  throw new ApiError(404, 'NOT_FOUND', 'Метод API не найден.');
}

/**
 * Единый HTTP-роутер Golden Craft Season 3 для Netlify Functions.
 *
 * Обслуживает все маршруты /api/* same-origin: серверную аутентификацию
 * администратора, привилегированные операции и публичную отправку заявки
 * (POST /api/applications). Cookie сессии всегда first-party, CORS не нужен.
 */
export async function handleApiRequest(
  request: Request,
  context?: NetlifyFunctionContext,
): Promise<Response> {
  const method = (request.method || 'GET').toUpperCase();
  let route = 'unknown';

  try {
    const path = resolveApiPath(request);
    route = `${method} ${path}`;

    if (method === 'OPTIONS') {
      throw methodNotAllowed();
    }

    const clientIp = requestIp(request, context?.ip);

    // Публичная отправка заявки (замена Firebase callable submitApplication).
    if (path === '/applications') {
      if (method !== 'POST') methodNotAllowed();
      const body = await readJsonBody(request);
      const result = await submitApplicationCore(body, clientIp);
      return jsonResponse(200, result);
    }

    if (path === '/admin' || path.startsWith('/admin/')) {
      return await handleAdminRoutes(request, method, path);
    }

    const authResponse = await handleAuthRoutes(request, method, path, clientIp);
    if (authResponse) return authResponse;

    throw new ApiError(404, 'NOT_FOUND', 'Метод API не найден.');
  } catch (error) {
    return errorResponse(error, { route, errorForLog: safeLogError(error) });
  }
}

/**
 * Netlify Functions (Web API): default export вызывается рантаймом Netlify
 * как (request: Request, context) => Response.
 */
export default handleApiRequest;
