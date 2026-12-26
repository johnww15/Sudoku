import { SAMPLE_PUZZLE } from '@sudoku/shared';
import type { Difficulty } from '@sudoku/shared';
import type { PuzzleDto } from '@sudoku/shared/responses';
import { describe, expect, it, vi } from 'vitest';
import { createMemoryPuzzlePool, POOL_SIZE } from '../../../persistence/pool/pool';
import { createMemoryRecordStore, newRecord } from '../../../persistence/records/records';
import { createMemoryGameStore } from '../../../persistence/saved/saved';
import { POOL_LOW, refillPool } from './refillPool';
import type { RefillDependencies } from './refillPool';

const puzzle = (difficulty: Difficulty, id: string): PuzzleDto => ({
  id,
  difficulty,
  number: 1,
  givens: SAMPLE_PUZZLE.puzzle,
  solution: SAMPLE_PUZZLE.solution,
});

const completed = (id: string) =>
  newRecord(
    { id, difficulty: 'easy', number: 1, elapsedMs: 1, mistakes: 0, hintsUsed: 0 },
    'completed',
  );

function server() {
  let next = 0;
  return vi.fn<RefillDependencies['fetchPuzzles']>((difficulty, count) =>
    Promise.resolve(Array.from({ length: count }, () => puzzle(difficulty, `p${next++}`))),
  );
}

const dependencies = (initial: PuzzleDto[] = [], records = createMemoryRecordStore()) => ({
  pool: createMemoryPuzzlePool(initial),
  records,
  gameStore: createMemoryGameStore(null),
  fetchPuzzles: server(),
});

describe('refillPool', () => {
  it('fills every difficulty', async () => {
    const deps = dependencies();
    expect(await refillPool(deps)).toBe(true);
    for (const difficulty of ['easy', 'medium', 'hard', 'insane'] as const) {
      expect(await deps.pool.list(difficulty)).toHaveLength(POOL_SIZE);
    }
  });

  it('asks for nothing while the pool is well stocked', async () => {
    const deps = dependencies();
    await refillPool(deps);
    await deps.pool.remove(
      (await deps.pool.list('easy')).slice(0, POOL_SIZE - POOL_LOW).map((entry) => entry.id),
    );
    deps.fetchPuzzles.mockClear();
    await refillPool(deps);
    expect(deps.fetchPuzzles).not.toHaveBeenCalled();
  });

  it('drops played puzzles and asks the server not to send them', async () => {
    const deps = dependencies(
      [puzzle('easy', 'done'), puzzle('easy', 'fresh')],
      createMemoryRecordStore([completed('done')]),
    );
    await refillPool(deps);
    expect(deps.fetchPuzzles).toHaveBeenCalledWith('easy', POOL_SIZE - 1, ['done', 'fresh']);
    const ids = (await deps.pool.list('easy')).map((entry) => entry.id);
    expect(ids).toContain('fresh');
    expect(ids).not.toContain('done');
  });

  it('keeps what it has when the server cannot be reached', async () => {
    const deps = dependencies(
      [puzzle('easy', 'done')],
      createMemoryRecordStore([completed('done')]),
    );
    deps.fetchPuzzles.mockRejectedValue(new Error('offline'));
    await expect(refillPool(deps)).rejects.toThrow('offline');
    expect(await deps.pool.list('easy')).toHaveLength(1);
  });

  it('reports a device that will not store the puzzles', async () => {
    const deps = dependencies();
    deps.pool.add = () => Promise.resolve(false);
    expect(await refillPool(deps)).toBe(false);
  });
});
