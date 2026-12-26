import { SAMPLE_PUZZLE } from '@sudoku/shared';
import type { PuzzleDto } from '@sudoku/shared/responses';
import { describe, expect, it } from 'vitest';
import { createIndexedDbPuzzlePool, POOL_SIZE, withPuzzles } from './pool';

const puzzle = (number: number, difficulty: PuzzleDto['difficulty'] = 'easy'): PuzzleDto => ({
  id: `00000000-0000-4000-8000-${difficulty === 'easy' ? '0' : '1'}${String(number).padStart(11, '0')}`,
  difficulty,
  number,
  givens: SAMPLE_PUZZLE.puzzle,
  solution: SAMPLE_PUZZLE.solution,
});

describe('withPuzzles', () => {
  it('keeps each puzzle once', () => {
    expect(withPuzzles([puzzle(1)], [puzzle(1), puzzle(2)])).toEqual([puzzle(1), puzzle(2)]);
  });

  it('caps each difficulty, dropping the oldest', () => {
    const many = Array.from({ length: POOL_SIZE + 2 }, (_, index) => puzzle(index + 1));
    const kept = withPuzzles([puzzle(1, 'hard')], many);
    expect(kept.filter((entry) => entry.difficulty === 'easy')).toEqual(many.slice(2));
    expect(kept).toContainEqual(puzzle(1, 'hard'));
  });
});

describe('createIndexedDbPuzzlePool without IndexedDB', () => {
  it('works from memory and says nothing was stored', async () => {
    const pool = createIndexedDbPuzzlePool();
    expect(await pool.add([puzzle(1), puzzle(2, 'hard')])).toBe(false);
    expect(await pool.list('easy')).toEqual([puzzle(1)]);
    await pool.remove([puzzle(1).id]);
    expect(await pool.list('easy')).toEqual([]);
  });
});
