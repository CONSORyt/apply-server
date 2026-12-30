import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, resolveApiPath } from './http/api';

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  requireSessionAndCsrf: vi.fn(),
  destroySessionByToken: vi.fn(),
  loginAdmin: vi.fn(),
  changeAdminPassword: vi.fn(),
  writeAuthAudit: vi.fn(),
  submitApplicationCore: vi.fn(),
  reviewApplicationCore: vi.fn(),
  resendNotificationCore: vi.fn(),
  listApplicationsForAdmin: vi.fn(),
  listMailLogsForAdmin: vi.fn(),
  refreshPublicStatsCore: vi.fn(),
}));

vi.mock('./auth/session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./auth/session')>();
  return {
    ...actual,
    requireSession: mocks.requireSession,
    requireSessionAndCsrf: mocks.requireSessionAndCsrf,
    destroySessionByToken: mocks.destroySessionByToken,
  };
});

vi.mock('./auth/service', () => ({
  loginAdmin: mocks.loginAdmin,
  changeAdminPassword: mocks.changeAdminPassword,
  writeAuthAudit: mocks.writeAuthAudit,
}));

vi.mock('./applications/submit', () => ({
  submitApplicationCore: mocks.submitApplicationCore,
}));

vi.mock('./applications/review', () => ({
  reviewApplicationCore: mocks.reviewApplicationCore,
}));

vi.mock('./mail/resend', () => ({
  resendNotificationCore: mocks.resendNotificationCore,
}));

vi.mock('./admin/data', () => ({
  listApplicationsForAdmin: mocks.listApplicationsForAdmin,
  listMailLogsForAdmin: mocks.listMailLogsForAdmin,
}));

vi.mock('./admin/stats', () => ({
  refreshPublicStatsCore: mocks.refreshPublicStatsCore,
}));

import { handleApiRequest } from './adminApi';

const ORIGIN = 'https://apply.goldencraft.fun';

const session = {
  email: 'supp-goldencraft@outlook.com',
  displayName: 'Администратор',
  role: 'owner' as const,
  sessionId: 'session-id',
  csrfToken: 'c'.repeat(43),
  expiresAt: Date.now() + 60_000,
};

function get(path: string, headers?: Record<string, string>): Request {
  return new Request(`${ORIGIN}${path}`, { method: 'GET', headers });
}

function post(path: string, body: unknown, headers?: Record<string, string>): Request {
  return new Request(`${ORIGIN}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.destroySessionByToken.mockResolvedValue(undefined);
  mocks.writeAuthAudit.mockResolvedValue(undefined);
});

describe('resolveApiPath', () => {
  it.each([
    ['https://x.test/api/auth/login', '/auth/login'],
    ['https://x.test/.netlify/functions/api/auth/login', '/auth/login'],
    ['https://x.test/adminApi/auth/login', '/auth/login'],
    ['https://x.test/api/auth/login/', '/auth/login'],
    ['https://x.test/api', '/'],
  ])('normalizes %s -> %s', (url, expected) => {
    expect(resolveApiPath({ url })).toBe(expected);
  });
});

describe('auth routes', () => {
  it('GET /api/auth/session without cookie returns 200 authenticated:false with API headers', async () => {
    mocks.requireSession.mockRejectedValue(
      new ApiError(401, 'UNAUTHENTICATED', 'Требуется вход в аккаунт администратора.'),
    );
    const response = await handleApiRequest(get('/api/auth/session'));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ authenticated: false });
    expect(response.headers.get('cache-control')).toBe('no-store, no-cache, must-revalidate, private');
    expect(response.headers.get('pragma')).toBe('no-cache');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(mocks.requireSession).toHaveBeenCalledTimes(1);
  });

  it('GET /api/auth/session with stale cookie clears it on response', async () => {
    mocks.requireSession.mockRejectedValue(new ApiError(401, 'UNAUTHENTICATED', 'Требуется вход.'));
    const response = await handleApiRequest(
      get('/api/auth/session', { cookie: '__Host-gc_admin_session=stale-token-value' }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ authenticated: false });
    const cookie = response.headers.get('set-cookie') ?? '';
    expect(cookie).toContain('__Host-gc_admin_session=;');
    expect(cookie).toContain('Max-Age=0');
  });

  it('GET /api/auth/session with valid session returns admin and csrfToken', async () => {
    mocks.requireSession.mockResolvedValue(session);
    const response = await handleApiRequest(
      get('/api/auth/session', { cookie: '__Host-gc_admin_session=valid-token-value' }),
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({
      authenticated: true,
      admin: { email: session.email, displayName: session.displayName, role: 'owner' },
      csrfToken: session.csrfToken,
    });
    expect(typeof body.expiresAt).toBe('string');
  });

  it('POST /api/auth/login sets the hardened session cookie and returns csrfToken', async () => {
    mocks.loginAdmin.mockResolvedValue({
      admin: { email: session.email, displayName: session.displayName, role: 'owner' },
      token: 'session-token-value',
      csrfToken: 'csrf-token-value',
      expiresAt: Date.UTC(2027, 0, 2, 3, 4, 5),
    });

    const response = await handleApiRequest(
      post(
        '/api/auth/login',
        { email: 'supp-goldencraft@outlook.com', password: 'correct-password' },
        { 'x-nf-client-connection-ip': '203.0.113.7' },
      ),
      { ip: '198.51.100.9' },
    );

    expect(response.status).toBe(200);
    expect(mocks.loginAdmin).toHaveBeenCalledWith(
      { email: 'supp-goldencraft@outlook.com', password: 'correct-password' },
      '203.0.113.7',
    );
    const cookie = response.headers.get('set-cookie') ?? '';
    expect(cookie).toContain('__Host-gc_admin_session=session-token-value');
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Max-Age=43200');
    const body = await response.json();
    expect(body).toMatchObject({ ok: true, csrfToken: 'csrf-token-value' });
    expect(body.expiresAt).toBe('2027-01-02T03:04:05.000Z');
    expect(JSON.stringify(body)).not.toContain('session-token-value');
  });

  it('POST /api/auth/login falls back to context.ip when proxy headers are absent', async () => {
    mocks.loginAdmin.mockResolvedValue({
      admin: session,
      token: 't',
      csrfToken: 'c',
      expiresAt: Date.now() + 1000,
    });
    await handleApiRequest(post('/api/auth/login', { email: 'a@b.c', password: 'x' }), {
      ip: '198.51.100.9',
    });
    expect(mocks.loginAdmin.mock.calls[0]?.[1]).toBe('198.51.100.9');
  });

  it('rejects non-JSON and malformed JSON bodies for auth routes', async () => {
    const wrongType = await handleApiRequest(
      new Request(`${ORIGIN}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'text/plain' },
        body: 'email=a',
      }),
    );
    expect(wrongType.status).toBe(415);
    expect((await wrongType.json()).error.code).toBe('UNSUPPORTED_MEDIA_TYPE');

    const badJson = await handleApiRequest(post('/api/auth/login', '{not-json'));
    expect(badJson.status).toBe(400);
    expect((await badJson.json()).error.code).toBe('INVALID_JSON');
    expect(mocks.loginAdmin).not.toHaveBeenCalled();
  });

  it('rejects oversized JSON bodies', async () => {
    const response = await handleApiRequest(post('/api/auth/login', 'x'.repeat(40 * 1024)));
    expect(response.status).toBe(413);
    expect((await response.json()).error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('POST /api/auth/logout without cookie returns 200 and clears cookie', async () => {
    const response = await handleApiRequest(post('/api/auth/logout', {}));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.get('set-cookie')).toContain('Max-Age=0');
    expect(mocks.requireSessionAndCsrf).not.toHaveBeenCalled();
  });

  it('POST /api/auth/logout with session and CSRF destroys the session', async () => {
    mocks.requireSessionAndCsrf.mockResolvedValue(session);
    const response = await handleApiRequest(
      post('/api/auth/logout', {}, { cookie: '__Host-gc_admin_session=abc', 'x-csrf-token': session.csrfToken }),
    );
    expect(response.status).toBe(200);
    expect(mocks.destroySessionByToken).toHaveBeenCalledWith('abc');
    expect(mocks.writeAuthAudit).toHaveBeenCalledWith('auth.logout');
    expect(response.headers.get('set-cookie')).toContain('Max-Age=0');
  });

  it('POST /api/auth/logout with invalid CSRF returns 403 and keeps session', async () => {
    mocks.requireSessionAndCsrf.mockRejectedValue(new ApiError(403, 'CSRF_INVALID', 'CSRF error'));
    const response = await handleApiRequest(
      post('/api/auth/logout', {}, { cookie: '__Host-gc_admin_session=abc' }),
    );
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe('CSRF_INVALID');
    expect(mocks.destroySessionByToken).not.toHaveBeenCalled();
  });

  it('POST /api/auth/change-password requires session+CSRF and clears cookie', async () => {
    mocks.requireSessionAndCsrf.mockResolvedValue(session);
    mocks.changeAdminPassword.mockResolvedValue({
      ok: true,
      reauthRequired: true,
      sessionsRevoked: 2,
    });
    const response = await handleApiRequest(
      post(
        '/api/auth/change-password',
        { currentPassword: 'old-password', newPassword: 'new-password' },
        { 'x-nf-client-connection-ip': '203.0.113.7' },
      ),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, reauthRequired: true, sessionsRevoked: 2 });
    expect(mocks.changeAdminPassword).toHaveBeenCalledWith(
      { currentPassword: 'old-password', newPassword: 'new-password' },
      '203.0.113.7',
    );
    expect(response.headers.get('set-cookie')).toContain('Max-Age=0');
  });
});

describe('admin routes', () => {
  it('GET /api/admin/applications without session returns 401 and no data', async () => {
    mocks.requireSession.mockRejectedValue(
      new ApiError(401, 'UNAUTHENTICATED', 'Требуется вход в аккаунт администратора.'),
    );
    const response = await handleApiRequest(get('/api/admin/applications'));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      error: {
        code: 'UNAUTHENTICATED',
        message: 'Требуется вход в аккаунт администратора.',
      },
    });
    expect(mocks.listApplicationsForAdmin).not.toHaveBeenCalled();
    expect(mocks.requireSessionAndCsrf).not.toHaveBeenCalled();
  });

  it('GET /api/admin/applications returns whitelisted list for a valid session', async () => {
    mocks.requireSession.mockResolvedValue(session);
    mocks.listApplicationsForAdmin.mockResolvedValue([{ id: 'app1', applicationNumber: 'GC3-0001' }]);
    const response = await handleApiRequest(get('/api/admin/applications'));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      applications: [{ id: 'app1', applicationNumber: 'GC3-0001' }],
    });
  });

  it('GET /api/admin/applications/:id/mail-logs validates document id', async () => {
    mocks.requireSession.mockResolvedValue(session);
    const bad = await handleApiRequest(get('/api/admin/applications/bad.id/mail-logs'));
    expect(bad.status).toBe(400);
    expect((await bad.json()).error.code).toBe('INVALID_ARGUMENT');

    mocks.listMailLogsForAdmin.mockResolvedValue([{ id: 'log1' }]);
    const good = await handleApiRequest(get('/api/admin/applications/app_123/mail-logs'));
    expect(good.status).toBe(200);
    expect(mocks.listMailLogsForAdmin).toHaveBeenCalledWith('app_123');
    expect(await good.json()).toEqual({ ok: true, logs: [{ id: 'log1' }] });
  });

  it('POST review without valid CSRF returns 403 and never calls business logic', async () => {
    mocks.requireSessionAndCsrf.mockRejectedValue(
      new ApiError(403, 'CSRF_INVALID', 'Проверка безопасности не пройдена.'),
    );
    const response = await handleApiRequest(
      post('/api/admin/applications/app_123/review', { status: 'accepted' }),
    );
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe('CSRF_INVALID');
    expect(mocks.reviewApplicationCore).not.toHaveBeenCalled();
  });

  it('POST review passes body, applicationId and admin identity to reviewApplicationCore', async () => {
    mocks.requireSessionAndCsrf.mockResolvedValue(session);
    mocks.reviewApplicationCore.mockResolvedValue({
      ok: true,
      applicationNumber: 'GC3-0001',
      previousStatus: 'pending',
      status: 'accepted',
      statusChanged: true,
      acceptedCount: 1,
    });
    const response = await handleApiRequest(
      post(
        '/api/admin/applications/app_123/review',
        { status: 'accepted', moderatorComment: 'Добро пожаловать', expectedStatus: 'pending' },
        { 'x-csrf-token': session.csrfToken },
      ),
    );
    expect(response.status).toBe(200);
    expect(mocks.reviewApplicationCore).toHaveBeenCalledWith(
      {
        applicationId: 'app_123',
        status: 'accepted',
        moderatorComment: 'Добро пожаловать',
        expectedStatus: 'pending',
      },
      session,
    );
    expect((await response.json()).status).toBe('accepted');
  });

  it('POST resend calls resendNotificationCore with the validated applicationId', async () => {
    mocks.requireSessionAndCsrf.mockResolvedValue(session);
    mocks.resendNotificationCore.mockResolvedValue({ ok: true, logId: 'app_123_accepted_manual_1' });
    const response = await handleApiRequest(
      post('/api/admin/applications/app_123/resend', {}, { 'x-csrf-token': session.csrfToken }),
    );
    expect(response.status).toBe(200);
    expect(mocks.resendNotificationCore).toHaveBeenCalledWith('app_123', session);
    expect(await response.json()).toEqual({ ok: true, logId: 'app_123_accepted_manual_1' });
  });

  it('POST /api/admin/stats/refresh calls refreshPublicStatsCore', async () => {
    mocks.requireSessionAndCsrf.mockResolvedValue(session);
    mocks.refreshPublicStatsCore.mockResolvedValue({
      ok: true,
      season: 3,
      totalSeats: 30,
      acceptedCount: 0,
      availableSeats: 30,
      applicationsOpen: true,
      totalApplications: 0,
    });
    const response = await handleApiRequest(post('/api/admin/stats/refresh', {}));
    expect(response.status).toBe(200);
    expect(mocks.refreshPublicStatsCore).toHaveBeenCalledWith(session);
  });

  it('unknown admin route with session returns 404', async () => {
    mocks.requireSession.mockResolvedValue(session);
    const response = await handleApiRequest(get('/api/admin/unknown'));
    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe('NOT_FOUND');
  });

  it('unexpected server error becomes generic 500 without leaking details', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mocks.requireSession.mockResolvedValue(session);
    mocks.listApplicationsForAdmin.mockRejectedValue(new Error('secret internal detail'));
    const response = await handleApiRequest(get('/api/admin/applications'));
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).not.toContain('secret internal detail');
    expect(JSON.parse(text).error.code).toBe('INTERNAL');
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});

describe('public application route', () => {
  it('POST /api/applications forwards JSON and hashed-IP source to submitApplicationCore', async () => {
    mocks.submitApplicationCore.mockResolvedValue({
      ok: true,
      duplicate: false,
      applicationId: 'app_new',
      applicationNumber: 'GC3-0002',
    });
    const payload = { minecraftNick: 'Player_One', submissionId: 'uuid-here' };

    const response = await handleApiRequest(
      post(
        '/api/applications',
        payload,
        {
          'x-nf-client-connection-ip': '203.0.113.7',
          'x-forwarded-for': '198.51.100.1, 10.0.0.1',
        },
      ),
      { ip: '192.0.2.1' },
    );

    expect(response.status).toBe(200);
    expect(mocks.submitApplicationCore).toHaveBeenCalledWith(payload, '203.0.113.7');
    expect(await response.json()).toEqual({
      ok: true,
      duplicate: false,
      applicationId: 'app_new',
      applicationNumber: 'GC3-0002',
    });
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('POST /api/applications preserves 429 details and Retry-After headers', async () => {
    mocks.submitApplicationCore.mockRejectedValue(
      new ApiError(429, 'resource-exhausted', 'Слишком много попыток.', {
        details: { reason: 'RATE_LIMITED_IP', retryAfter: '2027-01-01T00:00:00.000Z' },
        headers: { 'Retry-After': '60' },
      }),
    );
    const response = await handleApiRequest(post('/api/applications', {}));
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('60');
    expect(await response.json()).toEqual({
      error: {
        code: 'resource-exhausted',
        message: 'Слишком много попыток.',
        details: { reason: 'RATE_LIMITED_IP', retryAfter: '2027-01-01T00:00:00.000Z' },
      },
    });
  });

  it('rejects unsupported methods and unknown routes', async () => {
    const getSubmit = await handleApiRequest(get('/api/applications'));
    expect(getSubmit.status).toBe(405);
    expect((await getSubmit.json()).error.code).toBe('METHOD_NOT_ALLOWED');

    const options = await handleApiRequest(
      new Request(`${ORIGIN}/api/auth/session`, { method: 'OPTIONS' }),
    );
    expect(options.status).toBe(405);

    const unknown = await handleApiRequest(get('/api/does-not-exist'));
    expect(unknown.status).toBe(404);
    expect((await unknown.json()).error.code).toBe('NOT_FOUND');
  });
});
