import { describe, expect, it } from 'vitest';
import { ALL_UNITS, BOXES, COLS, ROWS, boxOf, cellIndex, colOf, parsePuzzle, rowOf } from './board';
import { SAMPLE_PUZZLE } from '../../testing/fixtures/sample-puzzle';
import { isSolved } from '../rules/rules';

describe('board geometry', () => {
  it('maps indices to rows, columns and boxes', () => {
    expect([rowOf(0), colOf(0), boxOf(0)]).toEqual([0, 0, 0]);
    expect([rowOf(80), colOf(80), boxOf(80)]).toEqual([8, 8, 8]);
    expect([rowOf(14), colOf(14), boxOf(14)]).toEqual([1, 5, 1]);
    expect(cellIndex(4, 7)).toBe(43);
  });

  it('builds 27 units of 9 distinct cells, each cell in exactly 3 units', () => {
    expect(ROWS).toHaveLength(9);
    expect(COLS).toHaveLength(9);
    expect(BOXES).toHaveLength(9);
    expect(ALL_UNITS).toHaveLength(27);
    const counts = new Array<number>(81).fill(0);
    for (const unit of ALL_UNITS) {
      expect(new Set(unit).size).toBe(9);
      for (const i of unit) counts[i] = (counts[i] ?? 0) + 1;
    }
    expect(counts.every((n) => n === 3)).toBe(true);
  });
});

describe('parsePuzzle', () => {
  it('reads digits and treats 0 and . as empty', () => {
    const values = parsePuzzle('1.' + '0'.repeat(79));
    expect(values).toHaveLength(81);
    expect(values.slice(0, 3)).toEqual([1, 0, 0]);
  });

  it('rejects wrong length and bad characters', () => {
    expect(() => parsePuzzle('123')).toThrow();
    expect(() => parsePuzzle('x'.repeat(81))).toThrow();
  });
});

describe('sample puzzle fixture', () => {
  const givens = parsePuzzle(SAMPLE_PUZZLE.puzzle);
  const solution = parsePuzzle(SAMPLE_PUZZLE.solution);

  it('has a valid solution', () => {
    expect(isSolved(solution)).toBe(true);
  });

  it('agrees with its solution on every given', () => {
    givens.forEach((value, i) => {
      if (value !== 0) expect(solution[i]).toBe(value);
    });
  });
});
