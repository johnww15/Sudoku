import { APP_NAME } from '@sudoku/shared';
import { Hono } from 'hono';
import type { DatabaseStatus } from './health';

export interface AppDependencies {
  checkDatabase: () => Promise<DatabaseStatus>;
}

export function createApp({ checkDatabase }: AppDependencies) {
  const app = new Hono().basePath('/api');

  app.get('/health', async (c) => {
    try {
      const { schemaVersion } = await checkDatabase();
      return c.json({ ok: true, app: APP_NAME, db: 'ok', schemaVersion });
    } catch (error) {
      console.error('Health check failed:', error instanceof Error ? error.message : error);
      return c.json({ ok: false, app: APP_NAME, db: 'error' }, 503);
    }
  });

  return app;
}
