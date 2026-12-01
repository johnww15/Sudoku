import { serve } from '@hono/node-server';
import { createApp } from './app';
import { getDatabase } from './db';
import { loadLocalEnv } from './env';
import { checkDatabase } from './health';

loadLocalEnv();

const app = createApp({ checkDatabase: () => checkDatabase(getDatabase()) });
const port = Number(process.env.PORT ?? 3001);

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`API listening on http://localhost:${info.port}`);
});
