import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';

/**
 * Публичная конфигурация Firebase нужна только для чтения
 * publicStats/season3 (обезличенная статистика мест).
 *
 * Отправка заявки и вся админ-панель работают через собственный
 * same-origin API /api/* (Netlify Functions); Firebase Authentication
 * и Cloud Functions SDK в браузере не используются.
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId,
);

export const firebaseProjectId = firebaseConfig.projectId;

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let emulatorsConnected = false;

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  db = getFirestore(app);

  if (import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true' && !emulatorsConnected) {
    emulatorsConnected = true;
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    // eslint-disable-next-line no-console
    console.info('[Golden Craft] Firebase Firestore emulator enabled (127.0.0.1:8080).');
  }
}

export { app, db };

export interface FirebaseServices {
  app: FirebaseApp;
  db: Firestore;
}

export function requireFirebase(): FirebaseServices {
  if (!app || !db) {
    throw new Error(
      'Firebase не настроен. Заполните VITE_FIREBASE_* переменные окружения (см. .env.example).',
    );
  }
  return { app, db };
}
