import { serve } from '@hono/node-server';
import { createApp } from './app/app';
import { createAchievementStore } from './achievements/achievementStore/achievementStore';
import { createGameStore } from './games/gameStore/gameStore';
import { createAccountStore } from './auth/accountStore/accountStore';
import { getDatabase } from './db/db';
import { loadLocalEnv } from './db/env';
import { createPreferenceStore } from './preferences/preferenceStore/preferenceStore';
import { checkDatabase } from './routes/health';
import { createPuzzleStore } from './routes/puzzles/puzzles';

loadLocalEnv();

const app = createApp({
  checkDatabase: () => checkDatabase(getDatabase()),
  puzzles: createPuzzleStore(getDatabase),
  accounts: createAccountStore(getDatabase),
  games: createGameStore(getDatabase),
  achievements: createAchievementStore(getDatabase),
  preferences: createPreferenceStore(getDatabase),
});
const port = Number(process.env.PORT ?? 3001);

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`API listening on http://localhost:${info.port}`);
});
