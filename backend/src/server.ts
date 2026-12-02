import { serve } from '@hono/node-server';
import { createApp } from './app';
import { getDatabase } from './db';
import { loadLocalEnv } from './env';
import { checkDatabase } from './health';
import { createPuzzleStore } from './puzzles';

loadLocalEnv();

const app = createApp({
  checkDatabase: () => checkDatabase(getDatabase()),
  puzzles: createPuzzleStore(getDatabase),
});
const port = Number(process.env.PORT ?? 3001);

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`API listening on http://localhost:${info.port}`);
});
