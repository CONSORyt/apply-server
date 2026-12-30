import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { TOTAL_SEATS } from '@shared/constants';
import type { PublicStats } from '@/types';
import { isFirebaseConfigured, requireFirebase } from '@/lib/firebase';
import { messageFromError } from '@/lib/errors';

const DEFAULT_STATS: PublicStats = {
  season: 3,
  totalSeats: TOTAL_SEATS,
  acceptedCount: 0,
  availableSeats: TOTAL_SEATS,
  applicationsOpen: true,
  totalApplications: 0,
};

export function usePublicStats() {
  const [stats, setStats] = useState<PublicStats>(DEFAULT_STATS);
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [dataAvailable, setDataAvailable] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }

    const { db } = requireFirebase();
    const unsubscribe = onSnapshot(
      doc(db, 'publicStats', 'season3'),
      (snapshot) => {
        if (!snapshot.exists()) {
          setLoading(false);
          return;
        }
        const data = snapshot.data();
        const totalSeats = Number(data.totalSeats) || TOTAL_SEATS;
        const acceptedCount = Math.max(0, Math.min(totalSeats, Number(data.acceptedCount) || 0));
        setStats({
          season: Number(data.season) || 3,
          totalSeats,
          acceptedCount,
          availableSeats: Math.max(0, totalSeats - acceptedCount),
          applicationsOpen: data.applicationsOpen !== false && acceptedCount < totalSeats,
          totalApplications: Number(data.totalApplications) || 0,
        });
        setDataAvailable(true);
        setLoading(false);
        setError(null);
      },
      (snapshotError) => {
        setError(messageFromError(snapshotError));
        setLoading(false);
      },
    );

    return unsubscribe;
  }, []);

  return { stats, loading, error, dataAvailable, isConfigured: isFirebaseConfigured };
}
