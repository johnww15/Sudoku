import { APP_NAME } from '@sudoku/shared';
import { puzzleQuerySchema } from '@sudoku/shared/api';
import type { HealthResponse, PuzzlesResponse } from '@sudoku/shared/api';
import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { addAuthRoutes } from '../auth/authRoutes/authRoutes';
import type { AccountStore } from '../auth/accountStore/accountStore';
import type { DatabaseStatus } from '../routes/health';
import type { PuzzleStore } from '../routes/puzzles/puzzles';
import { fail } from './fail';

export interface AppDependencies {
  checkDatabase: () => Promise<DatabaseStatus>;
  puzzles: PuzzleStore;
  /** Without it the account endpoints do not exist. */
  accounts?: AccountStore;
}

export function createApp({ checkDatabase, puzzles, accounts }: AppDependencies) {
  const app = new Hono().basePath('/api');

  app.notFound((c) => fail(c, 404, 'not_found', 'No such endpoint.'));
  app.use(secureHeaders());
  app.onError((error, c) => {
    // A failed query's own message lists its parameters, which can include a password hash.
    const reason = error.cause instanceof Error ? error.cause.message : error.name;
    console.error('Unhandled API error:', reason);
    return fail(c, 500, 'internal', 'Something went wrong.');
  });

  app.get('/health', async (c) => {
    try {
      const { schemaVersion } = await checkDatabase();
      return c.json({ ok: true, app: APP_NAME, db: 'ok', schemaVersion } satisfies HealthResponse);
    } catch (error) {
      console.error('Health check failed:', error instanceof Error ? error.message : error);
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
      // Results are random per request, so they must never be cached.
      c.header('Cache-Control', 'no-store');
      if (number !== undefined) {
        const puzzle = await puzzles.byNumber(difficulty, number);
        if (!puzzle) return fail(c, 404, 'not_found', 'No puzzle has that number.');
        return c.json({ puzzles: [puzzle] } satisfies PuzzlesResponse);
      }
      const picked = await puzzles.pick({ difficulty, count, exclude });
      return c.json({ puzzles: picked } satisfies PuzzlesResponse);
    } catch (error) {
      console.error('Puzzle lookup failed:', error instanceof Error ? error.message : error);
      return fail(c, 503, 'unavailable', 'Puzzles are unavailable right now.');
    }
  });

  if (accounts) addAuthRoutes(app, accounts);

  return app;
}
