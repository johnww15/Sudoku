import type { FinishedGame } from '@sudoku/shared/api';
import { and, count, desc, eq, inArray } from 'drizzle-orm';
import type { Database } from '../../db/db';
import { games, puzzles } from '../../db/schema';

export interface GameStore {
  /** The grid of each of these puzzles that exists. */
  puzzleGivens(ids: readonly string[]): Promise<Map<string, string>>;
  /** Games already saved are left as they are, so a retry changes nothing. */
  save(userId: string, finished: readonly FinishedGame[]): Promise<void>;
  /** Newest first. */
  list(userId: string): Promise<FinishedGame[]>;
  count(userId: string): Promise<number>;
  completedPuzzleIds(userId: string): Promise<string[]>;
}

export function createGameStore(getDb: () => Database): GameStore {
  return {
    async puzzleGivens(ids) {
      if (ids.length === 0) return new Map();
      const rows = await getDb()
        .select({ id: puzzles.id, givens: puzzles.givens })
        .from(puzzles)
        .where(inArray(puzzles.id, [...ids]));
      return new Map(rows.map((row) => [row.id, row.givens]));
    },

    async save(userId, finished) {
      if (finished.length === 0) return;
      await getDb()
        .insert(games)
        .values(
          finished.map(({ id, endedAt, ...game }) => ({
            ...game,
            userId,
            clientGameId: id,
            endedAt: new Date(endedAt),
          })),
        )
        .onConflictDoNothing();
    },

    async list(userId) {
      const rows = await getDb()
        .select()
        .from(games)
        .where(eq(games.userId, userId))
        .orderBy(desc(games.endedAt));
      return rows.map((row) => ({
        id: row.clientGameId,
        puzzleId: row.puzzleId,
        difficulty: row.difficulty,
        number: row.number,
        status: row.status,
        elapsedMs: row.elapsedMs,
        mistakes: row.mistakes,
        hintsUsed: row.hintsUsed,
        endedAt: row.endedAt.getTime(),
      }));
    },

    async count(userId) {
      const [row] = await getDb()
        .select({ total: count() })
        .from(games)
        .where(eq(games.userId, userId));
      return row?.total ?? 0;
    },

    async completedPuzzleIds(userId) {
      const rows = await getDb()
        .selectDistinct({ id: games.puzzleId })
        .from(games)
        .where(and(eq(games.userId, userId), eq(games.status, 'completed')));
      return rows.map((row) => row.id);
    },
  };
}
