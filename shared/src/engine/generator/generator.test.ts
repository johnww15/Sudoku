import { describe, expect, it } from 'vitest';
import { isSolved } from '../../gameplay/rules/rules';
import { carvePuzzle, createRandom, generateCandidate, randomSolution, shuffle } from './generator';
import { checkPuzzle } from '../solver/solver';

describe('createRandom', () => {
  it('gives the same sequence for the same seed and different sequences for different seeds', () => {
    const a = createRandom(1);
    const b = createRandom(1);
    const c = createRandom(2);
    const first = Array.from({ length: 5 }, () => a());
    expect(Array.from({ length: 5 }, () => b())).toEqual(first);
    expect(Array.from({ length: 5 }, () => c())).not.toEqual(first);
    expect(first.every((value) => value >= 0 && value < 1)).toBe(true);
  });
});

describe('shuffle', () => {
  it('returns a permutation without changing the input', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const result = shuffle(input, createRandom(3));
    expect([...result].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});

describe('randomSolution', () => {
  it('produces valid complete grids that differ between seeds', () => {
    const grids = [1, 2, 3, 4, 5].map((seed) => randomSolution(createRandom(seed)));
    for (const grid of grids) expect(isSolved(grid)).toBe(true);
    expect(new Set(grids.map((grid) => grid.join(''))).size).toBe(grids.length);
  });
});

describe('carvePuzzle', () => {
  it('never leaves a puzzle with more than one solution, and keeps only true givens', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const random = createRandom(seed);
      const solution = randomSolution(random);
      const puzzle = carvePuzzle(solution, 22 + (seed % 20), random);
      const check = checkPuzzle(puzzle);
      expect(check.status, `seed ${seed}`).toBe('unique');
      expect(check.solution).toEqual(solution);
      puzzle.forEach((digit, cell) => {
        if (digit !== 0) expect(digit).toBe(solution[cell]);
      });
    }
  });

  it('stops at the requested number of givens when it can', () => {
    const random = createRandom(9);
    const puzzle = carvePuzzle(randomSolution(random), 40, random);
    expect(puzzle.filter((digit) => digit !== 0)).toHaveLength(40);
  });

  it('does not change the solution it is given', () => {
    const random = createRandom(4);
    const solution = randomSolution(random);
    const copy = [...solution];
    carvePuzzle(solution, 30, random);
    expect(solution).toEqual(copy);
  });
});

describe('generateCandidate', () => {
  it('returns a unique puzzle together with its solution', () => {
    const { puzzle, solution } = generateCandidate(createRandom(11), 30);
    expect(checkPuzzle(puzzle).solution).toEqual(solution);
    expect(isSolved(solution)).toBe(true);
  });
});
