import { describe, expect, it } from 'vitest';
import { formatPuzzle, parsePuzzle } from '../../gameplay/board/board';
import { SAMPLE_PUZZLE } from '../../testing/fixtures/sample-puzzle';
import { isSolved } from '../../gameplay/rules/rules';
import { bitOf, combinations, digitsOf, maskOf, popcount, sees } from '../bits';
import { checkPuzzle, countSolutions, solve } from './solver';

const blank = (): number[] => new Array<number>(81).fill(0);

describe('solve', () => {
  it('solves a valid puzzle and keeps the givens', () => {
    const puzzle = parsePuzzle(SAMPLE_PUZZLE.puzzle);
    const solution = solve(puzzle);
    expect(solution).not.toBeNull();
    expect(formatPuzzle(solution ?? [])).toBe(SAMPLE_PUZZLE.solution);
    expect(isSolved(solution ?? [])).toBe(true);
    puzzle.forEach((digit, cell) => {
      if (digit !== 0) expect(solution?.[cell]).toBe(digit);
    });
  });

  it('returns null for an unsolvable puzzle', () => {
    expect(solve(unsolvable())).toBeNull();
  });

  it('does not change the grid it is given', () => {
    const puzzle = parsePuzzle(SAMPLE_PUZZLE.puzzle);
    const copy = [...puzzle];
    solve(puzzle);
    expect(puzzle).toEqual(copy);
  });
});

/** Row 0 holds 1-8 and a 9 sits below the last cell, so cell (0,8) has no possible digit. */
function unsolvable(): number[] {
  const grid = blank();
  [1, 2, 3, 4, 5, 6, 7, 8].forEach((digit, col) => (grid[col] = digit));
  grid[17] = 9;
  return grid;
}

describe('checkPuzzle', () => {
  it('recognises a unique puzzle', () => {
    const check = checkPuzzle(parsePuzzle(SAMPLE_PUZZLE.puzzle));
    expect(check.status).toBe('unique');
    expect(check.solutionCount).toBe(1);
  });

  it('recognises a puzzle with several solutions and stops counting at the limit', () => {
    const check = checkPuzzle(blank());
    expect(check.status).toBe('multiple');
    expect(check.solutionCount).toBe(2);
    expect(countSolutions(blank(), 5)).toBe(5);
  });

  it('recognises an unsolvable puzzle', () => {
    const check = checkPuzzle(unsolvable());
    expect(check.status).toBe('unsolvable');
    expect(check.solution).toBeNull();
  });

  it('rejects clashing givens', () => {
    const grid = blank();
    grid[0] = 5;
    grid[8] = 5; // same row
    expect(checkPuzzle(grid).status).toBe('invalid');
    const column = blank();
    column[0] = 5;
    column[72] = 5; // same column
    expect(checkPuzzle(column).status).toBe('invalid');
    const box = blank();
    box[0] = 5;
    box[20] = 5; // same box
    expect(checkPuzzle(box).status).toBe('invalid');
  });

  it('rejects malformed grids', () => {
    expect(checkPuzzle([1, 2, 3]).status).toBe('invalid');
    expect(checkPuzzle(blank().map((_, i) => (i === 0 ? 10 : 0))).status).toBe('invalid');
    expect(checkPuzzle(blank().map((_, i) => (i === 0 ? 1.5 : 0))).status).toBe('invalid');
  });

  it('accepts an already-solved grid as unique', () => {
    expect(checkPuzzle(parsePuzzle(SAMPLE_PUZZLE.solution)).status).toBe('unique');
  });
});

describe('bit helpers', () => {
  it('converts between digits and masks', () => {
    expect(bitOf(1)).toBe(1);
    expect(bitOf(9)).toBe(256);
    expect(maskOf(1, 3, 9)).toBe(0b100000101);
    expect(digitsOf(0b100000101)).toEqual([1, 3, 9]);
    expect(popcount(0b100000101)).toBe(3);
    expect(popcount(0)).toBe(0);
  });

  it('knows which cells see each other', () => {
    expect(sees(0, 8)).toBe(true); // row
    expect(sees(0, 72)).toBe(true); // column
    expect(sees(0, 10)).toBe(true); // box
    expect(sees(0, 40)).toBe(false);
    expect(sees(0, 0)).toBe(false);
  });

  it('lists combinations', () => {
    expect(combinations([1, 2, 3], 2)).toEqual([
      [1, 2],
      [1, 3],
      [2, 3],
    ]);
    expect(combinations([1, 2], 3)).toEqual([]);
  });
});
