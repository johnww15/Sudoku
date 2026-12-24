import styles from './ApiStatus.module.css';
import { useEffect, useState } from 'react';

type Status =
  | { state: 'loading' }
  | { state: 'ready'; api: 'ok'; db: 'ok' | 'error'; schemaVersion?: string }
  | { state: 'unreachable' };

interface HealthResponse {
  ok: boolean;
  db?: 'ok' | 'error';
  schemaVersion?: string;
}

/** Walking-skeleton status line: proves the browser reaches the API and the API reaches the database. */
export function ApiStatus() {
  const [status, setStatus] = useState<Status>({ state: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/health', { signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json()) as HealthResponse;
        setStatus({
          state: 'ready',
          api: 'ok',
          db: body.db === 'ok' ? 'ok' : 'error',
          schemaVersion: body.schemaVersion,
        });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          console.error('Health check failed:', error);
          setStatus({ state: 'unreachable' });
        }
      });
    return () => controller.abort();
  }, []);

  let text = 'Checking API…';
  if (status.state === 'unreachable') text = 'API: unreachable';
  if (status.state === 'ready') {
    text = `API: ok · Database: ${status.db}`;
    if (status.schemaVersion) text += ` · schema v${status.schemaVersion}`;
  }

  return (
    <p role="status" className={styles.status}>
      {text}
    </p>
  );
}
