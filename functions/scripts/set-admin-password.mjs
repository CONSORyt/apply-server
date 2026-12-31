#!/usr/bin/env node
/**
 * Установка/смена пароля единственного администратора Golden Craft.
 *
 * Пароль читается только из скрытого интерактивного ввода (или stdin при
 * --password-stdin для автоматизации), хешируется scrypt и сохраняется
 * в Firestore adminAuth/account. В исходниках, git и логах пароль и хеш
 * не появляются. Все активные сессии отзываются.
 *
 * Требуется доступ к Firebase Admin SDK:
 *   gcloud auth application-default login
 *   либо GOOGLE_APPLICATION_CREDENTIALS=path/to/service-account.json
 *
 * Примеры:
 *   npm --prefix functions run admin:set-password -- --project=your-project-id
 *   npm --prefix functions run admin:set-password -- --project=demo-goldencraft --password-stdin
 */

import { randomBytes, scrypt as scryptCallback } from 'node:crypto';
import { readFileSync } from 'node:fs';
import readline from 'node:readline';
import { promisify } from 'node:util';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

const ADMIN_EMAIL = 'supp-goldencraft@outlook.com';
const SCRYPT_N = 131072;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SCRYPT_MAX_MEMORY = 256 * 1024 * 1024;
const PASSWORD_MIN_LENGTH = 12;
const PASSWORD_MAX_LENGTH = 256;

const scryptAsync = promisify(scryptCallback);

function readFirebaseConfig() {
  try {
    return JSON.parse(readFileSync(new URL('../../.firebaserc', import.meta.url), 'utf8'));
  } catch {
    return null;
  }
}

function passwordIssues(password) {
  const issues = [];
  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    issues.push(`длина от ${PASSWORD_MIN_LENGTH} до ${PASSWORD_MAX_LENGTH} символов`);
  }
  if (!/[a-z]/.test(password)) issues.push('строчная латинская буква');
  if (!/[A-Z]/.test(password)) issues.push('заглавная латинская буква');
  if (!/[0-9]/.test(password)) issues.push('цифра');
  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(password)) issues.push('специальный символ');
  if (/[\s\u0000-\u001F\u007F]/.test(password)) issues.push('без пробелов и служебных символов');
  return issues;
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scryptAsync(password, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: SCRYPT_MAX_MEMORY,
  });
  return [
    'scrypt',
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    salt.toString('base64url'),
    Buffer.from(derived).toString('base64url'),
  ].join('$');
}

function promptHidden(question) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error('Интерактивный ввод недоступен. Используйте --password-stdin.'));
      return;
    }
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });
    let questionShown = false;
    rl._writeToOutput = (chunk) => {
      if (!questionShown) {
        process.stdout.write(question);
        questionShown = true;
        return;
      }
      if (String(chunk).includes('\n') || String(chunk).includes('\r')) {
        process.stdout.write('\n');
      }
    };
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

async function readNewPassword(args) {
  if (args.passwordStdin) {
    const input = readFileSync(0, 'utf8');
    return input.split(/\r?\n/)[0] ?? '';
  }
  const first = await promptHidden('Новый пароль администратора: ');
  const issues = passwordIssues(first);
  if (issues.length > 0) {
    throw new Error(`Пароль не соответствует требованиям: ${issues.join(', ')}.`);
  }
  const second = await promptHidden('Повторите пароль: ');
  if (first !== second) {
    throw new Error('Пароли не совпадают.');
  }
  return first;
}

function parseArgs(argv) {
  const args = { passwordStdin: false, project: undefined };
  for (const token of argv) {
    if (token === '--password-stdin') args.passwordStdin = true;
    else if (token.startsWith('--project=')) args.project = token.slice('--project='.length);
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const password = await readNewPassword(args);
  const issues = passwordIssues(password);
  if (issues.length > 0) {
    throw new Error(`Пароль не соответствует требованиям: ${issues.join(', ')}.`);
  }

  const firebaseConfig = readFirebaseConfig();
  const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
  const projectId =
    args.project ||
    process.env.GCLOUD_PROJECT ||
    process.env.FIREBASE_PROJECT_ID ||
    firebaseConfig?.projects?.default ||
    (emulatorHost ? 'demo-goldencraft' : undefined);

  if (!getApps().length) {
    if (emulatorHost) {
      initializeApp({ projectId: projectId ?? 'demo-goldencraft' });
    } else {
      initializeApp({
        credential: applicationDefault(),
        ...(projectId ? { projectId } : {}),
      });
    }
  }

  const db = getFirestore();
  const passwordHash = await hashPassword(password);
  const accountRef = db.doc('adminAuth/account');
  const now = Timestamp.now();
  const nextVersion = await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(accountRef);
    const existing = snapshot.exists ? (snapshot.data() ?? {}) : {};
    const currentVersion = Number(existing.passwordVersion ?? 0);
    const version = Number.isFinite(currentVersion) && currentVersion >= 0 ? Math.floor(currentVersion) + 1 : 1;
    transaction.set(accountRef, {
      email: ADMIN_EMAIL,
      passwordHash,
      passwordVersion: version,
      createdAt: existing.createdAt instanceof Timestamp ? existing.createdAt : now,
      passwordChangedAt: now,
      updatedAt: now,
      updatedBy: 'cli:set-admin-password',
    });
    return version;
  });

  async function deleteByQuery(query) {
    const snapshot = await query.get();
    let deleted = 0;
    for (let index = 0; index < snapshot.docs.length; index += 450) {
      const batch = db.batch();
      for (const doc of snapshot.docs.slice(index, index + 450)) {
        batch.delete(doc.ref);
        deleted += 1;
      }
      await batch.commit();
    }
    return deleted;
  }

  const sessionsRevoked = await deleteByQuery(
    db.collection('adminSessions').where('email', '==', ADMIN_EMAIL),
  );
  await deleteByQuery(db.collection('adminLoginLimits'));
  await db.collection('auditLogs').add({
    action: 'auth.password_reset_cli',
    actorEmail: ADMIN_EMAIL,
    actorName: 'CLI',
    passwordVersion: nextVersion,
    sessionsRevoked,
    createdAt: Timestamp.now(),
  });

  console.log('\n✓ Пароль администратора установлен');
  console.log(`  Email:              ${ADMIN_EMAIL}`);
  console.log(`  Версия пароля:      ${nextVersion}`);
  console.log(`  Сессий отозвано:    ${sessionsRevoked}`);
  console.log('  Хеш сохранён в adminAuth/account (scrypt), в файлы не записывался.\n');
}

main().catch((error) => {
  // Никогда не печатаем введённый пароль или хеш.
  console.error(`\nОшибка: ${error instanceof Error ? error.message : 'неизвестная ошибка'}\n`);
  process.exit(1);
});
