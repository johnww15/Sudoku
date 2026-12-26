import { createGame, SAMPLE_PUZZLE } from '@sudoku/shared';
import type { PuzzleDto } from '@sudoku/shared/responses';
import { describe, expect, it, vi } from 'vitest';
import { createMemoryPuzzlePool } from '../../../persistence/pool/pool';
import { createMemoryRecordStore, newRecord } from '../../../persistence/records/records';
import type { GameRecord } from '../../../persistence/records/records';
import { createMemoryGameStore } from '../../../persistence/saved/saved';
import type { SavedGame } from '../../../persistence/saved/saved';
import { startGame } from './startGame';

const dto: PuzzleDto = {
  id: 'new',
  difficulty: 'easy',
  number: 2,
  givens: SAMPLE_PUZZLE.puzzle,
  solution: SAMPLE_PUZZLE.solution,
};

const saved: SavedGame = {
  schemaVersion: 3,
  difficulty: 'easy',
  id: 'old',
  number: 1,
  seed: null,
  puzzle: SAMPLE_PUZZLE.puzzle,
  solution: SAMPLE_PUZZLE.solution,
  state: createGame(SAMPLE_PUZZLE.puzzle),
  elapsedMs: 5000,
  mistakes: 1,
};

function dependencies(
  inProgress: SavedGame | null = null,
  played: GameRecord[] = [],
  pooled: PuzzleDto[] = [],
) {
  return {
    pool: createMemoryPuzzlePool(pooled),
    gameStore: createMemoryGameStore(inProgress),
    records: createMemoryRecordStore(played),
    fetchNewPuzzle: vi.fn(() => Promise.resolve(dto)),
    fetchPuzzleByNumber: vi.fn(() => Promise.resolve(dto)),
    randomSeed: () => 7,
  };
}

const request = { difficulty: 'easy', number: null, seed: null } as const;

describe('startGame', () => {
  it('resumes the saved game without asking for a puzzle', async () => {
    const deps = dependencies(saved);
    const { game, replaces } = await startGame(request, deps);
    expect(game).toMatchObject({ id: 'old', elapsedMs: 5000, initialState: saved.state });
    expect(replaces).toBeNull();
    expect(deps.fetchNewPuzzle).not.toHaveBeenCalled();
  });

  it('names the game a new puzzle replaces, without touching it', async () => {
    const deps = dependencies(saved);
    const { game, replaces } = await startGame({ ...request, difficulty: 'hard' }, deps);
    expect(game.id).toBe('new');
    expect(replaces).toEqual(saved);
    expect(await deps.gameStore.load()).toEqual(saved);
    expect(await deps.records.list()).toEqual([]);
  });

  it('leaves the saved game when the request fails', async () => {
    const deps = dependencies(saved);
    deps.fetchPuzzleByNumber.mockRejectedValue(new Error('offline'));
    await expect(startGame({ ...request, number: 9 }, deps)).rejects.toThrow('offline');
    expect(await deps.gameStore.load()).toEqual(saved);
  });

  it('skips completed puzzles and disguises one served again', async () => {
    const done = newRecord(
      { id: 'new', difficulty: 'easy', number: 2, elapsedMs: 1, mistakes: 0, hintsUsed: 0 },
      'completed',
    );
    const deps = dependencies(null, [done]);
    const { game } = await startGame(request, deps);
    expect(deps.fetchNewPuzzle).toHaveBeenCalledWith('easy', ['new']);
    expect(game).toMatchObject({ seed: 7, repeatNotice: true });
    expect(game.puzzle).not.toBe(dto.givens);
  });
});

describe('startGame with a puzzle pool', () => {
  const pooled: PuzzleDto = { ...dto, id: 'pooled', number: 9 };
  const finished = newRecord(
    { id: 'pooled', difficulty: 'easy', number: 9, elapsedMs: 1, mistakes: 0, hintsUsed: 0 },
    'completed',
  );
  const offline = () => Promise.reject(new Error('offline'));

  it('takes a new puzzle from the pool without asking the server', async () => {
    const deps = dependencies(null, [], [pooled]);
    const { game } = await startGame(request, deps);
    expect(game).toMatchObject({ id: 'pooled', seed: null });
    expect(deps.fetchNewPuzzle).not.toHaveBeenCalled();
    expect(await deps.pool.list('easy')).toEqual([]);
  });

  it('passes over a pooled puzzle that has been played', async () => {
    const deps = dependencies(null, [finished], [pooled]);
    expect((await startGame(request, deps)).game.id).toBe('new');
  });

  it('repeats a played one in disguise rather than failing offline', async () => {
    const deps = { ...dependencies(null, [finished], [pooled]), fetchNewPuzzle: offline };
    const { game } = await startGame(request, deps);
    expect(game).toMatchObject({ id: 'pooled', seed: 7, repeatNotice: true });
  });

  it('fails when there is no connection and nothing pooled', async () => {
    const deps = { ...dependencies(), fetchNewPuzzle: offline };
    await expect(startGame(request, deps)).rejects.toThrow('offline');
  });
});
