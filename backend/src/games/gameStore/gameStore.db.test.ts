import { computeStats } from '@sudoku/shared';
import type { FinishedGame } from '@sudoku/shared/api';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAccountStore } from '../../auth/accountStore/accountStore';
import { puzzles } from '../../db/schema';
import { createTestDatabase } from '../../testing/testDatabase/testDatabase';
import type { TestDatabase } from '../../testing/testDatabase/testDatabase';
import { createGameStore } from './gameStore';
import type { GameStore } from './gameStore';

describe('game store on Postgres', () => {
  let database: TestDatabase;
  let store: GameStore;
  let puzzleId = '';
  let userId = '';
  let otherId = '';

  beforeAll(async () => {
    database = await createTestDatabase();
    store = createGameStore(() => database.db);
    const [puzzle] = await database.db
      .insert(puzzles)
      .values({
        difficulty: 'easy',
        number: 1,
        givens: '0'.repeat(81),
        solution: '1'.repeat(81),
        techniqueScore: 1,
        hardestTechnique: 'naked-single',
        generatorVersion: 1,
        canonicalHash: '2'.repeat(81),
      })
      .returning({ id: puzzles.id });
    puzzleId = puzzle?.id ?? '';
    const accounts = createAccountStore(() => database.db);
    userId = (await accounts.createUser('one', 'hash'))?.id ?? '';
    otherId = (await accounts.createUser('two', 'hash'))?.id ?? '';
  });
  afterAll(() => database?.close());

  const game = (id: string, endedAt: number, patch: Partial<FinishedGame> = {}): FinishedGame => ({
    id,
    puzzleId,
    difficulty: 'easy',
    number: 1,
    status: 'completed',
    elapsedMs: 60_000,
    mistakes: 1,
    hintsUsed: 2,
    endedAt,
    ...patch,
  });

  it('saves each game once and returns it as it was sent', async () => {
    const first = game('a', 1_000_000);
    const second = game('b', 2_000_000, { status: 'abandoned' });
    await store.save(userId, [first, second]);
    await store.save(userId, [first]);
    const listed = await store.list(userId);
    expect(listed).toEqual([second, first]);
    expect(await store.count(userId)).toBe(2);
    // The same statistics come out as from the device's own copy.
    expect(computeStats(listed, { now: 3_000_000 })).toEqual(
      computeStats([first, second], { now: 3_000_000 }),
    );
    expect(await store.completedPuzzleIds(userId)).toEqual([puzzleId]);
  });

  it('keeps players apart', async () => {
    await store.save(otherId, [game('a', 5_000_000)]);
    expect(await store.list(otherId)).toHaveLength(1);
    expect(await store.count(userId)).toBe(2);
  });

  it('knows which puzzles exist', async () => {
    const unknown = '00000000-0000-4000-8000-000000000000';
    expect([...(await store.puzzleGivens([puzzleId, unknown])).keys()]).toEqual([puzzleId]);
  });
});
