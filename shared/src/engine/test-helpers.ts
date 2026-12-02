import { CELL_COUNT, cellIndex } from '../board';
import { checkPuzzle } from './solver';
import { FULL_MASK, maskOf } from './bits';
import type { BoardState } from './state';

/** A board where every cell is empty with every candidate, so no technique finds anything yet. */
export function blankState(): BoardState {
  return {
    grid: new Array<number>(CELL_COUNT).fill(0),
    cands: new Array<number>(CELL_COUNT).fill(FULL_MASK),
  };
}

/** Sets the candidates of cells, given as `[row, col, ...digits]` (rows and columns from 0). */
export function withCandidates(state: BoardState, ...cells: number[][]): BoardState {
  for (const [row = 0, col = 0, ...digits] of cells) {
    state.cands[cellIndex(row, col)] = maskOf(...digits);
  }
  return state;
}

/** Removes a digit from the candidates of every cell for which `where` returns true. */
export function removeDigit(
  state: BoardState,
  digit: number,
  where: (cell: number) => boolean,
): BoardState {
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if (where(cell)) state.cands[cell] = (state.cands[cell] ?? 0) & ~maskOf(digit);
  }
  return state;
}

export const at = cellIndex;

/** Small seeded generator so tests are repeatable. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

/** A random complete grid, made by filling cells in order with shuffled digits. */
function randomSolution(random: () => number): number[] {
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
    for (const digit of shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9], random)) {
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

/** A unique puzzle with roughly `givens` clues, plus its solution. Only for tests. */
export function randomPuzzle(
  seed: number,
  givens: number,
): { puzzle: number[]; solution: number[] } {
  const random = seededRandom(seed);
  const solution = randomSolution(random);
  const puzzle = [...solution];
  let remaining = CELL_COUNT;
  for (const cell of shuffled([...puzzle.keys()], random)) {
    if (remaining <= givens) break;
    const digit = puzzle[cell] ?? 0;
    puzzle[cell] = 0;
    if (checkPuzzle(puzzle).status === 'unique') remaining--;
    else puzzle[cell] = digit;
  }
  return { puzzle, solution };
}
