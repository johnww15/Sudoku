import { createGame, SAMPLE_PUZZLE } from '@sudoku/shared';
import { describe, expect, it, vi } from 'vitest';
import { createMemoryRecordStore } from '../../../persistence/records/records';
import { createMemoryGameStore } from '../../../persistence/saved/saved';
import type { SavedGame } from '../../../persistence/saved/saved';
import { finishGame } from './finishGame';

const puzzle = { id: 'p', difficulty: 'easy', number: 1 } as const;
const progress = { elapsedMs: 60_000, mistakes: 1, hintsUsed: 0 };

const saved: SavedGame = {
  ...puzzle,
  schemaVersion: 3,
  seed: null,
  puzzle: SAMPLE_PUZZLE.puzzle,
  solution: SAMPLE_PUZZLE.solution,
  state: createGame(SAMPLE_PUZZLE.puzzle),
  elapsedMs: 59_000,
  mistakes: 1,
};

/** Stores that note the order in which they are written to. */
function stores() {
  const writes: string[] = [];
  const records = createMemoryRecordStore();
  const gameStore = createMemoryGameStore(saved);
  const report = vi.fn(() => {
    writes.push('report');
    return Promise.resolve([]);
  });
  return {
    writes,
    records: {
      ...records,
      add: (record: Parameters<typeof records.add>[0]) => {
        writes.push('record');
        return records.add(record);
      },
    },
    gameStore: {
      ...gameStore,
      clear: () => {
        writes.push('clear');
        return gameStore.clear();
      },
    },
    achievements: { report },
  };
}

describe('finishGame', () => {
  it('records the result, then clears the saved game, then reports it', async () => {
    const deps = stores();
    const result = await finishGame(puzzle, 'completed', progress, deps);
    expect(deps.writes).toEqual(['record', 'clear', 'report']);
    expect(result.record).toMatchObject({ puzzleId: 'p', status: 'completed', elapsedMs: 60_000 });
    expect(await deps.gameStore.load()).toBeNull();
    expect(deps.achievements.report).toHaveBeenCalledWith(
      { type: 'game_completed' },
      result.record.id,
    );
  });

  it('records a lost game as failed', async () => {
    const deps = stores();
    await finishGame(puzzle, 'failed', progress, deps);
    expect(await deps.records.list()).toMatchObject([{ status: 'failed' }]);
    expect(deps.achievements.report).toHaveBeenCalledWith({ type: 'game_abandoned' });
  });

  it('keeps the saved game when the result cannot be recorded', async () => {
    const deps = stores();
    deps.records.add = () => Promise.reject(new Error('full'));
    await expect(finishGame(puzzle, 'completed', progress, deps)).rejects.toThrow('full');
    expect(await deps.gameStore.load()).toEqual(saved);
  });
});
