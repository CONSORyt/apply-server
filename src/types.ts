import type { AdminRole } from '@shared/admin';
import type { ApplicationStatus } from '@shared/application';

/**
 * Записи, которые возвращает админский API (adminApi).
 * Даты сериализованы в ISO-строки; исходные Firestore Timestamp наружу
 * не отдаются, а прямой доступ клиента к Firestore для админ-данных закрыт.
 */
export interface ApplicationRecord {
  id: string;
  applicationNumber: string;
  minecraftNick: string;
  minecraftNickLower: string;
  age: number;
  email: string;
  emailLower: string;
  discord: string;
  timezone: string;
  experience: string;
  weeklyHours: number;
  channelUrl: string;
  subscribers: number;
  platformActivity: string;
  motivation: string;
  about: string;
  status: ApplicationStatus;
  moderatorComment: string;
  createdAt: string | null;
  updatedAt: string | null;
  statusChangedAt: string | null;
  decidedAt: string | null;
  decidedBy: string | null;
  decidedByName: string | null;
  lastReviewedAt: string | null;
  lastReviewedByName: string | null;
  source?: string;
  schemaVersion?: number;
}

export interface AdminProfile {
  email: string;
  displayName: string;
  role: AdminRole;
}

export type MailState = 'sending' | 'sent' | 'failed';

export interface MailLogRecord {
  id: string;
  applicationId: string;
  applicationNumber: string;
  minecraftNick: string;
  to: string;
  status: 'accepted' | 'rejected';
  state: MailState;
  attempts: number;
  provider: string;
  trigger: 'auto' | 'manual';
  error: string | null;
  providerMessageId: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  sentAt: string | null;
}

export interface PublicStats {
  season: number;
  totalSeats: number;
  acceptedCount: number;
  availableSeats: number;
  applicationsOpen: boolean;
  totalApplications: number;
}
