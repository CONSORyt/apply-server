import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { parseFirebaseServiceAccount } from './firebaseCredentials';

let firestore: Firestore | null = null;

function ensureApp(): void {
  if (getApps().length > 0) return;

  const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST?.trim();
  const projectIdEnv = process.env.FIREBASE_PROJECT_ID?.trim();
  const serviceAccount = parseFirebaseServiceAccount(process.env);
  const projectId = projectIdEnv || serviceAccount?.project_id;

  if (emulatorHost) {
    // Локальный эмулятор Firestore не требует реальных ключей.
    initializeApp({ projectId: projectId || 'demo-goldencraft' });
    return;
  }

  if (serviceAccount) {
    initializeApp({
      credential: cert(serviceAccount as Parameters<typeof cert>[0]),
      ...(projectId ? { projectId } : {}),
    });
    return;
  }

  // Локальный запуск скриптов/тестов с GOOGLE_APPLICATION_CREDENTIALS или
  // окружением, где доступны Application Default Credentials.
  initializeApp({
    credential: applicationDefault(),
    ...(projectId ? { projectId } : {}),
  });
}

export function getDb(): Firestore {
  if (!firestore) {
    ensureApp();
    firestore = getFirestore();
  }
  return firestore;
}

/**
 * Ленивая обёртка: Firebase Admin инициализируется при первом обращении к
 * Firestore, а не при импорте модуля. Это позволяет тестировать HTTP-роуты
 * без секретов и не создаёт лишних подключений на холодном старте.
 */
export const db: Firestore = new Proxy({} as Firestore, {
  get(_target, property): unknown {
    const instance = getDb() as unknown as Record<PropertyKey, unknown>;
    const value = instance[property];
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});
