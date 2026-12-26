import { attachDatabasePool } from '@vercel/functions';
import { handle } from 'hono/vercel';
import { createApp } from './app/app';
import { createAchievementStore } from './achievements/achievementStore/achievementStore';
import { createGameStore } from './games/gameStore/gameStore';
import { createAccountStore } from './auth/accountStore/accountStore';
import { getDatabase, getDatabasePool } from './db/db';
import { createPreferenceStore } from './preferences/preferenceStore/preferenceStore';
import { checkDatabase } from './routes/health';
import { createPuzzleStore } from './routes/puzzles/puzzles';

let poolAttached = false;

/** Connects on the first request, so a missing DATABASE_URL fails that request (503) instead of crashing the function at load. */
function database() {
  if (!poolAttached) {
    attachDatabasePool(getDatabasePool());
    poolAttached = true;
  }
  return getDatabase();
}

const app = createApp({
  checkDatabase: () => checkDatabase(database()),
  puzzles: createPuzzleStore(database),
  accounts: createAccountStore(database),
  games: createGameStore(database),
  achievements: createAchievementStore(database),
  preferences: createPreferenceStore(database),
});

export const GET = handle(app);
export const POST = handle(app);
export const PUT = handle(app);
export const PATCH = handle(app);
export const DELETE = handle(app);
