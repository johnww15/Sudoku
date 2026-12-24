import { canonicalForm, checkPuzzle, gradePuzzle, parsePuzzle } from '@sudoku/shared';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDatabase, getDatabase } from '../../db/db';
import { loadLocalEnv } from '../../db/env';
import { createPuzzleStore } from './puzzles';
import { puzzles } from '../../db/schema';

loadLocalEnv();

const LEVELS = ['easy', 'medium', 'hard', 'insane'] as const;

// Read-only. Runs only when a database is configured and has a seeded `puzzles` table, so it is
// skipped in CI and before the table exists. Point DATABASE_URL at a Neon branch to run it there.
describe.skipIf(!process.env.DATABASE_URL)('puzzles in the live database', () => {
  let seeded = false;
  const store = createPuzzleStore(getDatabase);

  beforeAll(async () => {
    const found = await getDatabase().execute<{ exists: string | null }>(
      sql`select to_regclass('public.puzzles') as exists`,
    );
    if (!found.rows[0]?.exists) return;
    const rows = await getDatabase().select({ id: puzzles.id }).from(puzzles).limit(1);
    seeded = rows.length > 0;
  });
  afterAll(closeDatabase);

  it('stores only unique puzzles whose difficulty and canonical form match the grader', async (ctx) => {
    if (!seeded) ctx.skip();
    const rows = await getDatabase().select().from(puzzles);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const grid = parsePuzzle(row.givens);
      const check = checkPuzzle(grid);
      expect(check.status, `${row.difficulty} #${row.number}`).toBe('unique');
      expect(check.solution?.join(''), `${row.difficulty} #${row.number}`).toBe(row.solution);
      const grade = gradePuzzle(grid);
      expect(grade.difficulty, `${row.difficulty} #${row.number}`).toBe(row.difficulty);
      expect(grade.score).toBe(row.techniqueScore);
      expect(grade.hardestTechnique).toBe(row.hardestTechnique);
      expect(canonicalForm(grid), `${row.difficulty} #${row.number}`).toBe(row.canonicalHash);
    }
  }, 120_000);

  it('numbers puzzles 1..n within each difficulty with no gaps or repeats', async (ctx) => {
    if (!seeded) ctx.skip();
    const rows = await getDatabase()
      .select({ difficulty: puzzles.difficulty, number: puzzles.number })
      .from(puzzles);
    for (const level of LEVELS) {
      const numbers = rows
        .filter((row) => row.difficulty === level)
        .map((row) => row.number)
        .sort((a, b) => a - b);
      expect(numbers, level).toEqual(numbers.map((_, index) => index + 1));
    }
  });

  it('picks the requested number of puzzles of the requested difficulty', async (ctx) => {
    if (!seeded) ctx.skip();
    for (const level of LEVELS) {
      const picked = await store.pick({ difficulty: level, count: 3, exclude: [] });
      if (picked.length === 0) continue;
      expect(picked.length).toBeLessThanOrEqual(3);
      expect(new Set(picked.map((p) => p.id)).size).toBe(picked.length);
      for (const puzzle of picked) {
        expect(puzzle.difficulty).toBe(level);
        expect(puzzle.givens).toHaveLength(81);
        expect(puzzle.solution).toHaveLength(81);
      }
    }
  });

  it('avoids excluded puzzles while unseen ones remain', async (ctx) => {
    if (!seeded) ctx.skip();
    const first = await store.pick({ difficulty: 'easy', count: 1, exclude: [] });
    const [seen] = first;
    if (!seen) return ctx.skip();
    for (let i = 0; i < 10; i++) {
      const next = await store.pick({ difficulty: 'easy', count: 2, exclude: [seen.id] });
      expect(next.map((p) => p.id)).not.toContain(seen.id);
    }
  });

  it('repeats puzzles instead of coming up short when everything has been seen', async (ctx) => {
    if (!seeded) ctx.skip();
    const all = await getDatabase()
      .select({ id: puzzles.id })
      .from(puzzles)
      .where(sql`${puzzles.difficulty} = 'easy'`);
    if (all.length < 2) return ctx.skip();
    const picked = await store.pick({
      difficulty: 'easy',
      count: 2,
      exclude: all.map((row) => row.id),
    });
    expect(picked).toHaveLength(2);
    expect(new Set(picked.map((p) => p.id)).size).toBe(2);
  });

  it('fetches a puzzle by number and returns null for a number that does not exist', async (ctx) => {
    if (!seeded) ctx.skip();
    const found = await store.byNumber('easy', 1);
    expect(found?.number).toBe(1);
    expect(found?.difficulty).toBe('easy');
    expect(await store.byNumber('easy', 999_999)).toBeNull();
  });
});
