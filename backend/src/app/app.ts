import { APP_NAME } from '@sudoku/shared';
import { puzzleQuerySchema } from '@sudoku/shared/api';
import type { PuzzlesResponse } from '@sudoku/shared/api';
import { Hono } from 'hono';
import type { DatabaseStatus } from '../routes/health';
import type { PuzzleStore } from '../routes/puzzles/puzzles';

export interface AppDependencies {
  checkDatabase: () => Promise<DatabaseStatus>;
  puzzles: PuzzleStore;
}

export function createApp({ checkDatabase, puzzles }: AppDependencies) {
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

  app.get('/puzzles', async (c) => {
    const parsed = puzzleQuerySchema.safeParse(c.req.query());
    if (!parsed.success) {
      return c.json(
        {
          error: 'invalid_query',
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
        400,
      );
    }
    const { difficulty, count, exclude, number } = parsed.data;

    try {
      // Results are random per request, so they must never be cached.
      c.header('Cache-Control', 'no-store');
      if (number !== undefined) {
        const puzzle = await puzzles.byNumber(difficulty, number);
        if (!puzzle) return c.json({ error: 'not_found' }, 404);
        return c.json({ puzzles: [puzzle] } satisfies PuzzlesResponse);
      }
      const picked = await puzzles.pick({ difficulty, count, exclude });
      return c.json({ puzzles: picked } satisfies PuzzlesResponse);
    } catch (error) {
      console.error('Puzzle lookup failed:', error instanceof Error ? error.message : error);
      return c.json({ error: 'unavailable' }, 503);
    }
  });

  return app;
}
