import { describe, expect, it } from 'vitest';
import { parsePuzzle } from '../board/board';
import { SAMPLE_PUZZLE } from '../../testing/fixtures/sample-puzzle';
import { isSolved } from './rules';

describe('isSolved', () => {
  const solution = parsePuzzle(SAMPLE_PUZZLE.solution);

  it('accepts a complete valid grid', () => {
    expect(isSolved(solution)).toBe(true);
  });

  it('rejects a grid with an empty cell', () => {
    const grid = [...solution];
    grid[40] = 0;
    expect(isSolved(grid)).toBe(false);
  });

  it('rejects a full grid with a duplicate in a row', () => {
    const grid = [...solution];
    grid[1] = grid[0] ?? 0;
    expect(isSolved(grid)).toBe(false);
  });

  it('rejects a grid whose rows and columns are valid but a box is not', () => {
    const grid = Array.from({ length: 81 }, (_, i) => (((i % 9) + Math.floor(i / 9)) % 9) + 1);
    expect(isSolved(grid)).toBe(false);
  });

  it('rejects the wrong length and out-of-range values', () => {
    expect(isSolved(solution.slice(0, 80))).toBe(false);
    const grid = [...solution];
    grid[5] = 10;
    expect(isSolved(grid)).toBe(false);
  });
});
