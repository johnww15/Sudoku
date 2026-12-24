import { CELL_COUNT } from '../../gameplay/board/board';
import { checkPuzzle } from '../solver/solver';

/** Bump when generation or grading changes in a way that should trigger re-grading stored puzzles. */
export const GENERATOR_VERSION = 1;

export type RandomSource = () => number;

/** A small repeatable random source (mulberry32). The same seed always gives the same sequence. */
export function createRandom(seed: number): RandomSource {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], random: RandomSource): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

/** A random complete, valid grid, built by filling cells in order with shuffled digits. */
export function randomSolution(random: RandomSource): number[] {
  const grid = new Array<number>(CELL_COUNT).fill(0);
  const fits = (cell: number, digit: number): boolean => {
    const row = Math.floor(cell / 9);
    const col = cell % 9;
    for (let i = 0; i < 9; i++) {
      if (grid[row * 9 + i] === digit || grid[i * 9 + col] === digit) return false;
    }
    const boxRow = row - (row % 3);
    const boxCol = col - (col % 3);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        if (grid[(boxRow + i) * 9 + boxCol + j] === digit) return false;
      }
    }
    return true;
  };
  const fill = (cell: number): boolean => {
    if (cell === CELL_COUNT) return true;
    for (const digit of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], random)) {
      if (!fits(cell, digit)) continue;
      grid[cell] = digit;
      if (fill(cell + 1)) return true;
      grid[cell] = 0;
    }
    return false;
  };
  fill(0);
  return grid;
}

/**
 * Removes digits in random order, keeping each removal only if exactly one solution remains,
 * until `targetGivens` is reached or no more can be removed. The result always has one solution.
 */
export function carvePuzzle(
  solution: readonly number[],
  targetGivens: number,
  random: RandomSource,
): number[] {
  const puzzle = [...solution];
  let givens = CELL_COUNT;
  for (const cell of shuffle([...puzzle.keys()], random)) {
    if (givens <= targetGivens) break;
    const digit = puzzle[cell] ?? 0;
    puzzle[cell] = 0;
    if (checkPuzzle(puzzle).status === 'unique') givens--;
    else puzzle[cell] = digit;
  }
  return puzzle;
}

export interface GeneratedPuzzle {
  puzzle: number[];
  solution: number[];
}

/** One candidate puzzle with a unique solution. It still has to be graded before it is kept. */
export function generateCandidate(random: RandomSource, targetGivens: number): GeneratedPuzzle {
  const solution = randomSolution(random);
  return { puzzle: carvePuzzle(solution, targetGivens, random), solution };
}
