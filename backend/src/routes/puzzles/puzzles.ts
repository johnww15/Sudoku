import type { PuzzleDto, PuzzleQuery } from '@sudoku/shared/api';
import { and, eq, inArray, notInArray, sql } from 'drizzle-orm';
import type { Database } from '../../db/db';
import { puzzles } from '../../db/schema';

type Difficulty = (typeof puzzles.difficulty.enumValues)[number];

/** What the API needs from storage; tests substitute an in-memory version. */
export interface PuzzleStore {
  /**
   * `count` random puzzles of a difficulty, avoiding `exclude` where possible. If the player has
   * seen everything, seen puzzles are repeated rather than returning too few.
   */
  pick(query: Pick<PuzzleQuery, 'difficulty' | 'count' | 'exclude'>): Promise<PuzzleDto[]>;
  /** One specific puzzle, or null when the number does not exist. */
  byNumber(difficulty: string, number: number): Promise<PuzzleDto | null>;
}

const columns = {
  id: puzzles.id,
  difficulty: puzzles.difficulty,
  number: puzzles.number,
  givens: puzzles.givens,
  solution: puzzles.solution,
};

/** `getDb` is called per request so nothing connects until the first lookup. */
export function createPuzzleStore(getDb: () => Database): PuzzleStore {
  return {
    async pick({ difficulty, count, exclude }) {
      const db = getDb();
      const level = difficulty as Difficulty;
      // ORDER BY random() scans the difficulty's rows; fine for a pool of a few thousand.
      const fresh = await db
        .select(columns)
        .from(puzzles)
        .where(
          exclude.length > 0
            ? and(eq(puzzles.difficulty, level), notInArray(puzzles.id, exclude))
            : eq(puzzles.difficulty, level),
        )
        .orderBy(sql`random()`)
        .limit(count);
      if (fresh.length >= count || exclude.length === 0) return fresh;

      const repeats = await db
        .select(columns)
        .from(puzzles)
        .where(and(eq(puzzles.difficulty, level), inArray(puzzles.id, exclude)))
        .orderBy(sql`random()`)
        .limit(count - fresh.length);
      return [...fresh, ...repeats];
    },

    async byNumber(difficulty, number) {
      const db = getDb();
      const rows = await db
        .select(columns)
        .from(puzzles)
        .where(and(eq(puzzles.difficulty, difficulty as Difficulty), eq(puzzles.number, number)))
        .limit(1);
      return rows[0] ?? null;
    },
  };
}
