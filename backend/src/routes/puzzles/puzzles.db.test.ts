import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { puzzles } from '../../db/schema';
import { createTestDatabase } from '../../testing/testDatabase/testDatabase';
import type { TestDatabase } from '../../testing/testDatabase/testDatabase';
import { createPuzzleStore } from './puzzles';
import type { PuzzleStore } from './puzzles';

/** Stand-in rows: the queries never read the grids, so they need only be the right size. */
function row(difficulty: 'easy' | 'hard', number: number) {
  const tag = `${difficulty}${number}`;
  return {
    difficulty,
    number,
    givens: tag.padEnd(81, '0'),
    solution: tag.padEnd(81, '1'),
    techniqueScore: number,
    hardestTechnique: 'naked-single',
    generatorVersion: 1,
    canonicalHash: tag.padEnd(81, '2'),
  };
}

const numbers = (picked: { number: number }[]) => picked.map((p) => p.number).sort();

describe('puzzle store on Postgres', () => {
  let database: TestDatabase;
  let store: PuzzleStore;
  /** Ids of the three easy puzzles, by number. */
  const easy = new Map<number, string>();

  beforeAll(async () => {
    database = await createTestDatabase();
    store = createPuzzleStore(() => database.db);
    const inserted = await database.db
      .insert(puzzles)
      .values([row('easy', 1), row('easy', 2), row('easy', 3), row('hard', 1)])
      .returning();
    for (const puzzle of inserted) {
      if (puzzle.difficulty === 'easy') easy.set(puzzle.number, puzzle.id);
    }
  });
  afterAll(() => database?.close());

  it('picks only puzzles of the requested difficulty, without repeating any', async () => {
    const picked = await store.pick({ difficulty: 'easy', count: 10, exclude: [] });

    expect(numbers(picked)).toEqual([1, 2, 3]);
    expect(picked.every((p) => p.difficulty === 'easy')).toBe(true);
  });

  it('returns exactly the columns the API sends', async () => {
    const [picked] = await store.pick({ difficulty: 'hard', count: 1, exclude: [] });

    expect(Object.keys(picked ?? {}).sort()).toEqual([
      'difficulty',
      'givens',
      'id',
      'number',
      'solution',
    ]);
  });

  it('avoids excluded puzzles while unseen ones remain', async () => {
    const exclude = [easy.get(1)!, easy.get(2)!];

    const picked = await store.pick({ difficulty: 'easy', count: 1, exclude });

    expect(numbers(picked)).toEqual([3]);
  });

  it('tops up with seen puzzles rather than coming up short', async () => {
    const exclude = [easy.get(1)!, easy.get(2)!];

    const picked = await store.pick({ difficulty: 'easy', count: 3, exclude });

    // The unseen one comes first, then the repeats.
    expect(picked[0]?.number).toBe(3);
    expect(numbers(picked)).toEqual([1, 2, 3]);
  });

  it('fetches a puzzle by difficulty and number', async () => {
    expect(await store.byNumber('easy', 2)).toMatchObject({ id: easy.get(2), number: 2 });
    expect(await store.byNumber('hard', 2)).toBeNull();
  });

  it('returns nothing for a difficulty with no puzzles', async () => {
    expect(await store.pick({ difficulty: 'insane', count: 1, exclude: [] })).toEqual([]);
  });
});
