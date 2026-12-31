#!/usr/bin/env node
/**
 * Инициализация/починка счётчиков и публичной статистики.
 * Безопасно запускать повторно. Требует Firebase Admin credentials.
 */

import { readFileSync } from 'node:fs';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';

const TOTAL_SEATS = 30;

function readFirebaseConfig() {
  try {
    return JSON.parse(readFileSync(new URL('../../.firebaserc', import.meta.url), 'utf8'));
  } catch {
    return null;
  }
}

const projectId =
  process.argv.find((arg) => arg.startsWith('--project='))?.split('=')[1] ||
  process.env.GCLOUD_PROJECT ||
  readFirebaseConfig()?.projects?.default;

if (!getApps().length) {
  initializeApp({
    credential: applicationDefault(),
    ...(projectId ? { projectId } : {}),
  });
}

const db = getFirestore();

try {
  const snapshot = await db.collection('applications').get();
  let maxSequence = 0;
  let accepted = 0;
  let pending = 0;
  let rejected = 0;

  for (const doc of snapshot.docs) {
    const data = doc.data();
    const number = typeof data.applicationNumber === 'string' ? data.applicationNumber : '';
    const sequence = Number.parseInt(number.split('-').at(-1) ?? '0', 10);
    if (Number.isFinite(sequence)) maxSequence = Math.max(maxSequence, sequence);

    if (data.status === 'accepted') accepted += 1;
    else if (data.status === 'rejected') rejected += 1;
    else pending += 1;
  }

  await db.doc('counters/applications').set(
    { value: maxSequence, updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  );

  await db.doc('counters/season').set(
    {
      accepted,
      totalSeats: TOTAL_SEATS,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  await db.doc('publicStats/season3').set(
    {
      season: 3,
      totalSeats: TOTAL_SEATS,
      acceptedCount: Math.min(accepted, TOTAL_SEATS),
      availableSeats: Math.max(0, TOTAL_SEATS - accepted),
      applicationsOpen: accepted < TOTAL_SEATS,
      totalApplications: snapshot.size,
      updatedAt: FieldValue.serverTimestamp(),
      repairedAt: Timestamp.now(),
    },
    { merge: true },
  );

  console.log('\n✓ Счётчики обновлены');
  console.log(`  Всего заявок:     ${snapshot.size}`);
  console.log(`  На рассмотрении:  ${pending}`);
  console.log(`  Принято:          ${accepted}`);
  console.log(`  Отклонено:        ${rejected}`);
  console.log(`  Номер счётчика:   ${maxSequence}\n`);
} catch (error) {
  console.error('Ошибка инициализации счётчиков:', error?.message ?? error);
  process.exit(1);
}
