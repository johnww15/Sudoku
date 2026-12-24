import { BOARD_SIZE, CELL_COUNT, boxOf, colOf, rowOf } from '../../gameplay/board/board';
import { FULL_MASK, bitOf, digitsOf, popcount } from '../bits';

export type PuzzleStatus = 'invalid' | 'unsolvable' | 'unique' | 'multiple';

export interface PuzzleCheck {
  status: PuzzleStatus;
  /** Number of solutions found, capped at the search limit (so at most 2 by default). */
  solutionCount: number;
  /** The first solution found, or null when there is none or the puzzle is invalid. */
  solution: number[] | null;
}

interface SearchState {
  cells: number[];
  rows: number[];
  cols: number[];
  boxes: number[];
}

function isWellFormed(grid: readonly number[]): boolean {
  return (
    grid.length === CELL_COUNT &&
    grid.every((v) => Number.isInteger(v) && v >= 0 && v <= BOARD_SIZE)
  );
}

/** Builds the search state, or returns null when two givens clash. */
function setup(grid: readonly number[]): SearchState | null {
  const state: SearchState = {
    cells: [...grid],
    rows: new Array<number>(BOARD_SIZE).fill(0),
    cols: new Array<number>(BOARD_SIZE).fill(0),
    boxes: new Array<number>(BOARD_SIZE).fill(0),
  };
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const digit = grid[cell] ?? 0;
    if (digit === 0) continue;
    const bit = bitOf(digit);
    const r = rowOf(cell);
    const c = colOf(cell);
    const b = boxOf(cell);
    if (((state.rows[r] ?? 0) & bit) !== 0 || ((state.cols[c] ?? 0) & bit) !== 0) return null;
    if (((state.boxes[b] ?? 0) & bit) !== 0) return null;
    state.rows[r] = (state.rows[r] ?? 0) | bit;
    state.cols[c] = (state.cols[c] ?? 0) | bit;
    state.boxes[b] = (state.boxes[b] ?? 0) | bit;
  }
  return state;
}

/** Backtracking search that always branches on the empty cell with the fewest options. */
function search(state: SearchState, limit: number, found: number[][]): void {
  let bestCell = -1;
  let bestMask = 0;
  let bestCount = 10;
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if ((state.cells[cell] ?? 0) !== 0) continue;
    const used =
      (state.rows[rowOf(cell)] ?? 0) |
      (state.cols[colOf(cell)] ?? 0) |
      (state.boxes[boxOf(cell)] ?? 0);
    const available = ~used & FULL_MASK;
    const count = popcount(available);
    if (count < bestCount) {
      bestCell = cell;
      bestMask = available;
      bestCount = count;
      if (count <= 1) break;
    }
  }
  if (bestCell === -1) {
    found.push([...state.cells]);
    return;
  }
  if (bestCount === 0) return;

  const r = rowOf(bestCell);
  const c = colOf(bestCell);
  const b = boxOf(bestCell);
  for (const digit of digitsOf(bestMask)) {
    const bit = bitOf(digit);
    state.cells[bestCell] = digit;
    state.rows[r] = (state.rows[r] ?? 0) | bit;
    state.cols[c] = (state.cols[c] ?? 0) | bit;
    state.boxes[b] = (state.boxes[b] ?? 0) | bit;
    search(state, limit, found);
    state.cells[bestCell] = 0;
    state.rows[r] = (state.rows[r] ?? 0) & ~bit;
    state.cols[c] = (state.cols[c] ?? 0) & ~bit;
    state.boxes[b] = (state.boxes[b] ?? 0) & ~bit;
    if (found.length >= limit) return;
  }
}

/**
 * Counts solutions, stopping once `limit` is reached (2 is enough to prove uniqueness).
 * A malformed grid or clashing givens counts as 0.
 */
export function countSolutions(grid: readonly number[], limit = 2): number {
  return checkPuzzle(grid, limit).solutionCount;
}

/** Returns the solved grid when the puzzle has at least one solution. */
export function solve(grid: readonly number[]): number[] | null {
  return checkPuzzle(grid, 1).solution;
}

/** Classifies a puzzle as invalid, unsolvable, unique or multi-solution. */
export function checkPuzzle(grid: readonly number[], limit = 2): PuzzleCheck {
  const state = isWellFormed(grid) ? setup(grid) : null;
  if (!state) return { status: 'invalid', solutionCount: 0, solution: null };
  const found: number[][] = [];
  search(state, limit, found);
  const solution = found[0] ?? null;
  if (found.length === 0) return { status: 'unsolvable', solutionCount: 0, solution: null };
  return {
    status: found.length === 1 ? 'unique' : 'multiple',
    solutionCount: found.length,
    solution,
  };
}
