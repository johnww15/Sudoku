import { BOARD_SIZE, CELL_COUNT } from '../gameplay/board/board';
import { FULL_MASK, PEERS, bitOf } from './bits';

export type TechniqueName =
  | 'nakedSingle'
  | 'hiddenSingle'
  | 'nakedPair'
  | 'hiddenPair'
  | 'pointingPair'
  | 'boxLineReduction'
  | 'nakedTriple'
  | 'hiddenTriple'
  | 'xWing'
  | 'xyWing'
  | 'swordfish';

export interface Placement {
  cell: number;
  digit: number;
}

export interface Elimination {
  cell: number;
  digit: number;
}

/** One logical deduction: place digits, remove candidates, or both. */
export interface Step {
  technique: TechniqueName;
  placements: Placement[];
  eliminations: Elimination[];
  /** Cells that form the pattern (for explaining a hint). */
  cells: number[];
  /** Digits that form the pattern. */
  digits: number[];
}

/** A grid plus the candidates still possible in each empty cell (0 for filled cells). */
export interface BoardState {
  grid: number[];
  cands: number[];
}

export function candidatesOf(state: BoardState, cell: number): number {
  return state.cands[cell] ?? 0;
}

export function cellValue(state: BoardState, cell: number): number {
  return state.grid[cell] ?? 0;
}

/** Candidates for every empty cell, computed from the filled cells alone. */
export function createState(grid: readonly number[]): BoardState {
  const cands = new Array<number>(CELL_COUNT).fill(0);
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if ((grid[cell] ?? 0) !== 0) continue;
    let mask = FULL_MASK;
    for (const peer of PEERS[cell] ?? []) {
      const digit = grid[peer] ?? 0;
      if (digit !== 0) mask &= ~bitOf(digit);
    }
    cands[cell] = mask;
  }
  return { grid: [...grid], cands };
}

export function applyStep(state: BoardState, step: Step): void {
  for (const { cell, digit } of step.placements) {
    state.grid[cell] = digit;
    state.cands[cell] = 0;
    const bit = bitOf(digit);
    for (const peer of PEERS[cell] ?? []) {
      state.cands[peer] = candidatesOf(state, peer) & ~bit;
    }
  }
  for (const { cell, digit } of step.eliminations) {
    state.cands[cell] = candidatesOf(state, cell) & ~bitOf(digit);
  }
}

/** True when an empty cell has no candidates left, meaning the board cannot be solved. */
export function hasContradiction(state: BoardState): boolean {
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if (cellValue(state, cell) === 0 && candidatesOf(state, cell) === 0) return true;
  }
  return false;
}

export function isComplete(state: BoardState): boolean {
  return state.grid.length === CELL_COUNT && state.grid.every((value) => value !== 0);
}

export const DIGITS: readonly number[] = Array.from({ length: BOARD_SIZE }, (_, i) => i + 1);
