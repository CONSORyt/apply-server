import { useCallback, useEffect, useState } from 'react';
import type { ApplicationRecord } from '@/types';
import { listApplications } from '@/lib/api';
import { messageFromError } from '@/lib/errors';

/**
 * Список заявок загружается только с сервера (adminApi) — прямого доступа
 * к Firestore у браузера нет. refresh() обновляет данные без скелетона.
 */
export function useApplications() {
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (silent: boolean) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const items = await listApplications();
      setApplications(items);
    } catch (loadError) {
      setError(messageFromError(loadError));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  const reload = useCallback(() => {
    void load(false);
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);

  return { applications, loading, error, reload, refresh };
}
