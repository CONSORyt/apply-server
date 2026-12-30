#!/usr/bin/env node
/**
 * Генерирует dist/_redirects для Netlify:
 *
 *   /api/*  /.netlify/functions/api/:splat  200
 *   /*      /index.html                    200
 *
 * /api/* обслуживается Netlify Function `api` (functions/dist/api.js).
 * Same-origin rewrite сохраняет cookie сессии администратора first-party
 * (__Host-gc_admin_session) и не требует CORS.
 *
 * Дополнительные переменные окружения для редиректов не нужны.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'dist');

const lines = [
  '# Сгенерировано scripts/write-api-redirects.mjs',
  '/api/*  /.netlify/functions/api/:splat  200',
  '/*  /index.html  200',
  '',
];

mkdirSync(outDir, { recursive: true });
writeFileSync(path.join(outDir, '_redirects'), lines.join('\n'), 'utf8');
console.log('[redirects] /api/* -> /.netlify/functions/api/:splat (200 rewrite)');
