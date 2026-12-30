import { FieldValue } from 'firebase-admin/firestore';
import { TOTAL_SEATS } from '../../../shared/constants';
import { db } from '../firebase';

export interface PublicStats {
  season: number;
  totalSeats: number;
  acceptedCount: number;
  availableSeats: number;
  applicationsOpen: boolean;
  totalApplications: number;
}

export async function countApplicationsByStatus(status: 'pending' | 'accepted' | 'rejected') {
  const snapshot = await db.collection('applications').where('status', '==', status).count().get();
  return snapshot.data().count;
}

export async function countAllApplications(): Promise<number> {
  const snapshot = await db.collection('applications').count().get();
  return snapshot.data().count;
}

export async function recomputePublicStats(): Promise<PublicStats> {
  const [total, accepted] = await Promise.all([countAllApplications(), countApplicationsByStatus('accepted')]);
  const acceptedCount = Math.min(TOTAL_SEATS, accepted);
  const stats: PublicStats = {
    season: 3,
    totalSeats: TOTAL_SEATS,
    acceptedCount,
    availableSeats: Math.max(0, TOTAL_SEATS - acceptedCount),
    applicationsOpen: accepted < TOTAL_SEATS,
    totalApplications: total,
  };

  await db.doc('publicStats/season3').set(
    {
      ...stats,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  return stats;
}
