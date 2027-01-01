/**
 * Golden Craft Season 3 — Netlify Functions.
 *
 * Netlify's AWS Lambda runtime requires a named `handler` export.
 * The HTTP router itself uses the standard Web Request/Response API, so this
 * adapter converts the Lambda event into a Request and maps the Response back.
 */

import { handleApiRequest } from './adminApi';

interface NetlifyEvent {
  rawUrl?: string;
  path?: string;
  httpMethod?: string;
  method?: string;
  headers?: Record<string, string | undefined>;
  multiValueHeaders?: Record<string, string[] | undefined>;
  body?: string | null;
  isBase64Encoded?: boolean;
}

interface NetlifyContext {
  ip?: string;
}

export async function handler(event: NetlifyEvent, context: NetlifyContext) {
  const headers = new Headers();

  for (const [key, value] of Object.entries(event.headers ?? {})) {
    if (typeof value === 'string') headers.set(key, value);
  }
  for (const [key, values] of Object.entries(event.multiValueHeaders ?? {})) {
    if (Array.isArray(values)) {
      headers.delete(key);
      for (const value of values) headers.append(key, value);
    }
  }

  const method = (event.httpMethod ?? event.method ?? 'GET').toUpperCase();
  const url =
    event.rawUrl ??
    `https://${headers.get('host') ?? 'localhost'}${event.path ?? '/'}`;

  let body: BodyInit | undefined;
  if (event.body && method !== 'GET' && method !== 'HEAD') {
    body = event.isBase64Encoded
      ? Buffer.from(event.body, 'base64')
      : event.body;
  }

  const request = new Request(url, { method, headers, body });
  const response = await handleApiRequest(request, { ip: context?.ip });

  return {
    statusCode: response.status,
    headers: Object.fromEntries(response.headers.entries()),
    body: await response.text(),
    isBase64Encoded: false,
  };
}
