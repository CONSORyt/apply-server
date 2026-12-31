#!/usr/bin/env node
/**
 * Локальный HTTP-адаптер для Netlify Function `api` (functions/dist/api.js).
 *
 * Позволяет разрабатывать и проверять /api/* без Netlify CLI и без Firebase
 * Cloud Functions:
 *   1) npm --prefix functions run build
 *   2) запустить эмулятор Firestore: firebase emulators:start --only firestore --project demo-goldencraft
 *   3) с FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 запустить:
 *        npm --prefix functions run dev:api
 *   4) npm run dev (Vite проксирует /api/* на http://127.0.0.1:8888)
 *
 * Переменные окружения:
 *   PORT=8888                  порт локального сервера
 *   FIRESTORE_EMULATOR_HOST    адрес эмулятора Firestore (127.0.0.1:8080)
 *   functions/.env             подхватывается, если существует (не логируется)
 *
 * ВАЖНО: скрипт предназначен только для локальной разработки и слушает
 * 127.0.0.1. В продакшене используется Netlify Functions.
 */

import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const envFile = path.resolve(here, '..', '.env');
if (existsSync(envFile) && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile(envFile);
  } catch (error) {
    console.warn('[dev-api] Не удалось загрузить functions/.env:', error instanceof Error ? error.message : error);
  }
}

const require = createRequire(import.meta.url);
const builtPath = path.resolve(here, '..', 'dist', 'api.js');
if (!existsSync(builtPath)) {
  console.error('[dev-api] Не найден functions/dist/api.js. Сначала выполните: npm --prefix functions run build');
  process.exit(1);
}

const loaded = require(builtPath);
const handler = loaded.default ?? loaded.handler;
if (typeof handler !== 'function') {
  console.error('[dev-api] functions/dist/api.js не экспортирует default handler.');
  process.exit(1);
}

const PORT = Number.parseInt(process.env.PORT || '8888', 10) || 8888;
const HOST = '127.0.0.1';
const MAX_BODY_BYTES = 1024 * 1024;

function jsonError(status, code, message) {
  return new Response(JSON.stringify({ error: { code, message } }), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

async function readBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error('PAYLOAD_TOO_LARGE');
      error.code = 'PAYLOAD_TOO_LARGE';
      throw error;
    }
    chunks.push(buffer);
  }
  if (size === 0) return undefined;
  return Buffer.concat(chunks);
}

const server = createServer(async (req, res) => {
  try {
    const method = (req.method || 'GET').toUpperCase();
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) headers.append(key, item);
      } else {
        headers.set(key, value);
      }
    }

    const remoteIp = req.socket.remoteAddress || '127.0.0.1';
    const clientIp = headers.get('x-forwarded-for')?.split(',')[0]?.trim() || headers.get('x-nf-client-connection-ip') || remoteIp;
    if (!headers.has('x-nf-client-connection-ip')) headers.set('x-nf-client-connection-ip', clientIp);

    let request;
    try {
      const body = await readBody(req);
      request = new Request(`http://${req.headers.host || `${HOST}:${PORT}`}${req.url || '/'}`, {
        method,
        headers,
        ...(body !== undefined && method !== 'GET' && method !== 'HEAD' ? { body } : {}),
      });
    } catch (error) {
      if (error && typeof error === 'object' && error.code === 'PAYLOAD_TOO_LARGE') {
        const response = jsonError(413, 'PAYLOAD_TOO_LARGE', 'Слишком большой запрос.');
        res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
        res.end(await response.text());
        return;
      }
      throw error;
    }

    const response = await handler(request, { ip: clientIp });
    const setCookies = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
    const outHeaders = {};
    response.headers.forEach((value, key) => {
      if (key.toLowerCase() === 'set-cookie') return;
      outHeaders[key] = value;
    });
    if (setCookies.length > 0) outHeaders['set-cookie'] = setCookies;
    res.writeHead(response.status, outHeaders);
    const payload = method === 'HEAD' ? null : Buffer.from(await response.arrayBuffer());
    res.end(payload);
  } catch (error) {
    console.error('[dev-api] Unhandled error:', error instanceof Error ? error.message : error);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    }
    res.end(JSON.stringify({ error: { code: 'INTERNAL', message: 'Внутренняя ошибка локального сервера.' } }));
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[dev-api] Netlify Function api доступна на http://${HOST}:${PORT}`);
  console.log('[dev-api] Vite proxy: /api/* -> http://127.0.0.1:' + PORT + '/*');
});
