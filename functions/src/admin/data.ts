import { Timestamp, type DocumentData } from 'firebase-admin/firestore';
import { isApplicationStatus } from '../../../shared/application';
import { db } from '../firebase';

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function number(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function iso(value: unknown): string | null {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value && typeof (value as { toDate?: unknown }).toDate === 'function') {
    try {
      return (value as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return null;
    }
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
  }
  return null;
}

function millis(value: unknown): number {
  const parsed = iso(value);
  if (!parsed) return 0;
  const time = Date.parse(parsed);
  return Number.isNaN(time) ? 0 : time;
}

function readMailState(value: unknown): 'sending' | 'sent' | 'failed' {
  return value === 'sent' || value === 'failed' ? value : 'sending';
}

/** Явный whitelist полей: наружу не уходят служебные флаги вроде rulesAccepted. */
export function serializeApplication(id: string, data: DocumentData) {
  return {
    id,
    applicationNumber: text(data.applicationNumber) || '—',
    minecraftNick: text(data.minecraftNick),
    minecraftNickLower: text(data.minecraftNickLower),
    age: number(data.age),
    email: text(data.email),
    emailLower: text(data.emailLower),
    discord: text(data.discord),
    timezone: text(data.timezone),
    experience: text(data.experience),
    weeklyHours: number(data.weeklyHours),
    channelUrl: text(data.channelUrl),
    subscribers: number(data.subscribers),
    platformActivity: text(data.platformActivity),
    motivation: text(data.motivation),
    about: text(data.about),
    status: isApplicationStatus(data.status) ? data.status : 'pending',
    moderatorComment: text(data.moderatorComment),
    createdAt: iso(data.createdAt),
    updatedAt: iso(data.updatedAt),
    statusChangedAt: iso(data.statusChangedAt),
    decidedAt: iso(data.decidedAt),
    decidedBy: text(data.decidedBy) || null,
    decidedByName: text(data.decidedByName) || null,
    lastReviewedAt: iso(data.lastReviewedAt),
    lastReviewedByName: text(data.lastReviewedByName) || null,
    source: text(data.source) || undefined,
    schemaVersion: typeof data.schemaVersion === 'number' ? data.schemaVersion : undefined,
  };
}

export function serializeMailLog(id: string, data: DocumentData) {
  return {
    id,
    applicationId: text(data.applicationId),
    applicationNumber: text(data.applicationNumber) || '—',
    minecraftNick: text(data.minecraftNick) || '—',
    to: text(data.to),
    status: data.status === 'accepted' ? ('accepted' as const) : ('rejected' as const),
    state: readMailState(data.state),
    attempts: number(data.attempts),
    provider: text(data.provider) || 'resend',
    trigger: data.trigger === 'manual' ? ('manual' as const) : ('auto' as const),
    error: text(data.error) || null,
    providerMessageId: text(data.providerMessageId) || null,
    createdAt: iso(data.createdAt),
    updatedAt: iso(data.updatedAt),
    sentAt: iso(data.sentAt),
  };
}

export async function listApplicationsForAdmin() {
  const snapshot = await db.collection('applications').get();
  return snapshot.docs
    .map((doc) => serializeApplication(doc.id, doc.data()))
    .sort((a, b) => millis(b.createdAt) - millis(a.createdAt));
}

export async function listMailLogsForAdmin(applicationId: string) {
  const snapshot = await db
    .collection('mailLogs')
    .where('applicationId', '==', applicationId)
    .get();
  return snapshot.docs
    .map((doc) => serializeMailLog(doc.id, doc.data()))
    .sort((a, b) => millis(b.createdAt) - millis(a.createdAt));
}
