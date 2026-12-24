import { CELL_COUNT, cellIndex } from '../gameplay/board/board';
import { carvePuzzle, createRandom, randomSolution } from '../engine/generator/generator';
import { FULL_MASK, maskOf } from '../engine/bits';
import type { BoardState } from '../engine/state';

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

/** A unique puzzle with roughly `givens` clues, plus its solution. Only for tests. */
export function randomPuzzle(
  seed: number,
  givens: number,
): { puzzle: number[]; solution: number[] } {
  const random = createRandom(seed);
  const solution = randomSolution(random);
  return { puzzle: carvePuzzle(solution, givens, random), solution };
}
