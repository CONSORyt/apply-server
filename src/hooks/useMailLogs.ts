import { useCallback, useEffect, useState } from 'react';
import type { MailLogRecord } from '@/types';
import { listMailLogs } from '@/lib/api';
import { messageFromError } from '@/lib/errors';

/** Журнал писем по заявке загружается через защищённый adminApi. */
export function useMailLogs(applicationId: string | null) {
  const [logs, setLogs] = useState<MailLogRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (silent: boolean) => {
      if (!applicationId) {
        setLogs([]);
        setLoading(false);
        setError(null);
        return;
      }
      if (!silent) setLoading(true);
      setError(null);
      try {
        const items = await listMailLogs(applicationId);
        setLogs(items);
      } catch (loadError) {
        setError(messageFromError(loadError));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [applicationId],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const reload = useCallback(() => load(true), [load]);

  return { logs, loading, error, reload };
}
