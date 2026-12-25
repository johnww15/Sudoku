import { createGame, SAMPLE_PUZZLE } from '@sudoku/shared';
import { describe, expect, it, vi } from 'vitest';
import { createMemoryRecordStore } from '../../../persistence/records/records';
import { createMemoryGameStore } from '../../../persistence/saved/saved';
import type { SavedGame } from '../../../persistence/saved/saved';
import { abandonSavedGame } from './abandonGame';

const saved: SavedGame = {
  schemaVersion: 3,
  difficulty: 'easy',
  id: 'puzzle-1',
  number: 7,
  seed: null,
  puzzle: SAMPLE_PUZZLE.puzzle,
  solution: SAMPLE_PUZZLE.solution,
  state: createGame(SAMPLE_PUZZLE.puzzle),
  elapsedMs: 90_000,
  mistakes: 2,
};

function stores() {
  const records = createMemoryRecordStore();
  const gameStore = createMemoryGameStore(saved);
  const report = vi.fn(() => Promise.resolve([]));
  return { records, gameStore, achievements: { report } };
}

describe('abandonSavedGame', () => {
  it('records the game as abandoned, keeping its puzzle, time and mistakes', async () => {
    const deps = stores();
    await abandonSavedGame(saved, deps);
    const [record] = await deps.records.list();
    expect(record).toMatchObject({
      puzzleId: 'puzzle-1',
      difficulty: 'easy',
      number: 7,
      status: 'abandoned',
      elapsedMs: 90_000,
      mistakes: 2,
    });
  });

  it('clears the saved game so it is not offered for resume', async () => {
    const deps = stores();
    await abandonSavedGame(saved, deps);
    expect(await deps.gameStore.load()).toBeNull();
  });

  it('reports it, so streak and games-played achievements count it', async () => {
    const deps = stores();
    await abandonSavedGame(saved, deps);
    expect(deps.achievements.report).toHaveBeenCalledWith({ type: 'game_abandoned' });
  });
});
