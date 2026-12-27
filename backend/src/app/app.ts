import { APP_NAME } from '@sudoku/shared';
import { puzzleQuerySchema } from '@sudoku/shared/api';
import type { HealthResponse, PuzzlesResponse } from '@sudoku/shared/api';
import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { addAchievementRoutes } from '../achievements/achievementRoutes/achievementRoutes';
import type { AchievementStore } from '../achievements/achievementStore/achievementStore';
import { addAuthRoutes } from '../auth/authRoutes/authRoutes';
import { addExportRoutes } from '../auth/exportRoutes/exportRoutes';
import { currentAccount } from '../auth/currentAccount';
import { addGameRoutes } from '../games/gameRoutes/gameRoutes';
import type { GameStore } from '../games/gameStore/gameStore';
import type { AccountStore } from '../auth/accountStore/accountStore';
import { addPreferenceRoutes } from '../preferences/preferenceRoutes/preferenceRoutes';
import type { PreferenceStore } from '../preferences/preferenceStore/preferenceStore';
import type { DatabaseStatus } from '../routes/health';
import type { PuzzleStore } from '../routes/puzzles/puzzles';
import { fail } from './fail';
import { logError } from './log';
import { address, allowed, tooMany } from './rateLimit';

interface AppDependencies {
  checkDatabase: () => Promise<DatabaseStatus>;
  puzzles: PuzzleStore;
  /** Without it the account endpoints do not exist. */
  accounts?: AccountStore;
  /** Saved games, which need accounts. */
  games?: GameStore;
  /** Unlocks of signed-in players, worked out from their saved games. */
  achievements?: AchievementStore;
  /** Settings of signed-in players. */
  preferences?: PreferenceStore;
}

export function createApp({
  checkDatabase,
  puzzles,
  accounts,
  games,
  achievements,
  preferences,
}: AppDependencies) {
  const app = new Hono().basePath('/api');

  app.notFound((c) => fail(c, 404, 'not_found', 'No such endpoint.'));
  // The API only ever answers with JSON, so nothing in an answer may load or frame anything.
  app.use(
    secureHeaders({
      contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      strictTransportSecurity: 'max-age=63072000; includeSubDomains',
      xFrameOptions: 'DENY',
      referrerPolicy: 'strict-origin-when-cross-origin',
    }),
  );
  app.onError((error, c) => {
    logError('unhandled', error);
    return fail(c, 500, 'internal', 'Something went wrong.');
  });

  app.get('/health', async (c) => {
    try {
      const { schemaVersion } = await checkDatabase();
      return c.json({ ok: true, app: APP_NAME, db: 'ok', schemaVersion } satisfies HealthResponse);
    } catch (error) {
      logError('health_check', error);
      return c.json({ ok: false, app: APP_NAME, db: 'error' } satisfies HealthResponse, 503);
    }
  });

  app.get('/puzzles', async (c) => {
    const parsed = puzzleQuerySchema.safeParse(c.req.query());
    if (!parsed.success) {
      const problems = parsed.error.issues.map(
        (issue) => `${issue.path.join('.')}: ${issue.message}`,
      );
      return fail(c, 400, 'invalid_query', problems.join('; '));
    }
    const { difficulty, count, exclude, number } = parsed.data;

    try {
      if (accounts && !(await allowed(accounts, 'puzzlesByAddress', address(c)))) {
        return tooMany(c);
      }
      // Results are random per request, so they must never be cached.
      c.header('Cache-Control', 'no-store');
      if (number !== undefined) {
        const puzzle = await puzzles.byNumber(difficulty, number);
        if (!puzzle) return fail(c, 404, 'not_found', 'No puzzle has that number.');
        return c.json({ puzzles: [puzzle] } satisfies PuzzlesResponse);
      }
      // A signed-in player is also spared the puzzles finished on their other devices.
      const account = accounts && games ? await currentAccount(c, accounts) : null;
      const seen = account && games ? await games.completedPuzzleIds(account.id) : [];
      const picked = await puzzles.pick({
        difficulty,
        count,
        exclude: [...new Set([...exclude, ...seen])],
      });
      return c.json({ puzzles: picked } satisfies PuzzlesResponse);
    } catch (error) {
      logError('puzzle_lookup', error);
      return fail(c, 503, 'unavailable', 'Puzzles are unavailable right now.');
    }
  });

  if (accounts) addAuthRoutes(app, accounts);
  if (accounts && games) addGameRoutes(app, accounts, games, achievements);
  if (accounts && games && achievements) addAchievementRoutes(app, accounts, games, achievements);
  if (accounts && preferences) addPreferenceRoutes(app, accounts, preferences);

  if (accounts && games && achievements && preferences) {
    addExportRoutes(app, { accounts, games, achievements, preferences });
  }

  return app;
}
