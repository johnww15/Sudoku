import { describe, expect, it } from 'vitest';
import { playedPuzzles } from './records';
import type { GameRecord } from './records';

function record(patch: Partial<GameRecord>): GameRecord {
  return {
    id: 'r',
    puzzleId: 'p1',
    difficulty: 'easy',
    number: 1,
    status: 'completed',
    elapsedMs: 1000,
    mistakes: 0,
    hintsUsed: 0,
    hintFree: true,
    endedAt: 1,
    ...patch,
  };
}

describe('playedPuzzles', () => {
  it('lists completed puzzles only', () => {
    const played = playedPuzzles([
      record({ id: 'a', puzzleId: 'a', status: 'abandoned' }),
      record({ id: 'b', puzzleId: 'b', status: 'failed' }),
      record({ id: 'c', puzzleId: 'c', number: 3 }),
    ]);
    expect(played).toEqual([{ id: 'c', difficulty: 'easy', number: 3 }]);
  });

  it('lists a puzzle once, at its latest completion, oldest first', () => {
    const played = playedPuzzles([
      record({ id: '1', puzzleId: 'x', number: 1, endedAt: 10 }),
      record({ id: '2', puzzleId: 'y', number: 2, endedAt: 20 }),
      record({ id: '3', puzzleId: 'x', number: 1, endedAt: 30 }),
    ]);
    expect(played.map((p) => p.id)).toEqual(['y', 'x']);
  });

  it('is empty without records', () => {
    expect(playedPuzzles([])).toEqual([]);
  });
});
