import { BOARD_SIZE, CELL_COUNT, cellIndex, colOf, parsePuzzle, rowOf } from './board';
import { isSolved } from './rules';

/** `notes` is a bitmask: bit (digit - 1) is set when that digit is pencilled in. */
export interface Cell {
  value: number;
  given: boolean;
  notes: number;
}

export interface GameState {
  puzzle: string;
  cells: readonly Cell[];
  selected: number | null;
  status: 'playing' | 'solved';
}

export type GameAction =
  | { type: 'select'; index: number | null }
  | { type: 'move'; dRow: number; dCol: number }
  | { type: 'enter'; digit: number }
  | { type: 'erase' }
  | { type: 'reset' };

export function createGame(puzzle: string): GameState {
  const cells = parsePuzzle(puzzle).map((value): Cell => ({ value, given: value !== 0, notes: 0 }));
  return { puzzle, cells, selected: null, status: 'playing' };
}

function setValue(state: GameState, index: number, value: number): GameState {
  const cell = state.cells[index];
  if (!cell || cell.given || cell.value === value) return state;
  const cells = state.cells.map((c, i) => (i === index ? { ...c, value, notes: 0 } : c));
  const solved = isSolved(cells.map((c) => c.value));
  return { ...state, cells, status: solved ? 'solved' : 'playing' };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  if (action.type === 'reset') return createGame(state.puzzle);
  if (state.status === 'solved') return state;

  switch (action.type) {
    case 'select': {
      const { index } = action;
      if (index !== null && (!Number.isInteger(index) || index < 0 || index >= CELL_COUNT)) {
        return state;
      }
      return index === state.selected ? state : { ...state, selected: index };
    }
    case 'move': {
      if (state.selected === null) return { ...state, selected: 0 };
      const row = Math.min(BOARD_SIZE - 1, Math.max(0, rowOf(state.selected) + action.dRow));
      const col = Math.min(BOARD_SIZE - 1, Math.max(0, colOf(state.selected) + action.dCol));
      const selected = cellIndex(row, col);
      return selected === state.selected ? state : { ...state, selected };
    }
    case 'enter': {
      const { digit } = action;
      if (state.selected === null || !Number.isInteger(digit) || digit < 1 || digit > 9) {
        return state;
      }
      return setValue(state, state.selected, digit);
    }
    case 'erase':
      return state.selected === null ? state : setValue(state, state.selected, 0);
  }
}
