import { BOARD_SIZE, CELL_COUNT, cellIndex, colOf, parsePuzzle, rowOf } from '../board/board';
import { peersOf } from '../highlights/highlights';
import { isSolved } from '../rules/rules';

/**
 * `notes` is a bitmask: bit (digit - 1) is set when that digit is pencilled in. `hint` marks a
 * digit revealed by a hint: it is locked like a given, but the player may not have placed it.
 */
export interface Cell {
  value: number;
  given: boolean;
  notes: number;
  hint: boolean;
}

/** One cell's change within an undoable step: its value and notes before and after. */
export interface CellChange {
  index: number;
  before: { value: number; notes: number };
  after: { value: number; notes: number };
}

/** One undoable step: a patch of cell changes, never a snapshot of the whole board. */
export type HistoryStep = readonly CellChange[];

/** Most steps kept for undo. Older steps are dropped first; redo is unaffected by the cap. */
export const MAX_HISTORY = 500;

export interface GameState {
  puzzle: string;
  cells: readonly Cell[];
  selected: number | null;
  status: 'playing' | 'solved';
  /** True while digits go in as pencil notes rather than values. */
  notesMode: boolean;
  /** Undo stack, oldest first, capped at MAX_HISTORY. */
  past: readonly HistoryStep[];
  /** Redo stack, next redo last. Cleared by any new action. */
  future: readonly HistoryStep[];
  /** Hints used so far. Hints are final: they are not part of the undo history. */
  hintsUsed: number;
}

/** Hints offered per game. */
export const HINT_LIMIT = 3;

export type GameAction =
  | { type: 'select'; index: number | null }
  | { type: 'move'; dRow: number; dCol: number }
  | { type: 'enter'; digit: number; clearPeerNotes?: boolean }
  | { type: 'erase' }
  | { type: 'toggleNotesMode' }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'reset' };

export function createGame(puzzle: string): GameState {
  const cells = parsePuzzle(puzzle).map((value): Cell => ({
    value,
    given: value !== 0,
    notes: 0,
    hint: false,
  }));
  return {
    puzzle,
    cells,
    selected: null,
    status: 'playing',
    notesMode: false,
    past: [],
    future: [],
    hintsUsed: 0,
  };
}

function withStatus(state: GameState, cells: readonly Cell[]): GameState {
  const solved = isSolved(cells.map((c) => c.value));
  return { ...state, cells, status: solved ? 'solved' : 'playing' };
}

/** Commits a step: applies it, pushes it on the undo stack and clears redo. Empty steps are no-ops. */
function commit(state: GameState, step: HistoryStep): GameState {
  if (step.length === 0) return state;
  const cells = state.cells.slice();
  for (const { index, after } of step) {
    const cell = cells[index];
    if (cell) cells[index] = { ...cell, ...after };
  }
  const past = [...state.past, step];
  if (past.length > MAX_HISTORY) past.splice(0, past.length - MAX_HISTORY);
  return withStatus({ ...state, past, future: [] }, cells);
}

function replay(state: GameState, step: HistoryStep, side: 'before' | 'after'): GameState {
  const cells = state.cells.slice();
  for (const change of step) {
    const cell = cells[change.index];
    // A cell filled by a hint since this step was taken stays as the hint left it.
    if (cell && !cell.hint) cells[change.index] = { ...cell, ...change[side] };
  }
  return withStatus({ ...state, selected: step[0]?.index ?? state.selected }, cells);
}

function change(cells: readonly Cell[], index: number, after: Partial<Cell>): CellChange | null {
  const cell = cells[index];
  if (!cell || cell.given || cell.hint) return null;
  const next = { value: after.value ?? cell.value, notes: after.notes ?? cell.notes };
  if (next.value === cell.value && next.notes === cell.notes) return null;
  return { index, before: { value: cell.value, notes: cell.notes }, after: next };
}

function compact(changes: readonly (CellChange | null)[]): CellChange[] {
  return changes.filter((c): c is CellChange => c !== null);
}

function setValue(state: GameState, index: number, value: number, clearPeers: boolean): GameState {
  const own = change(state.cells, index, { value, notes: 0 });
  if (!own || state.cells[index]?.value === value) return state;
  const peers =
    clearPeers && value !== 0
      ? peersOf(index).map((peer) => {
          const notes = state.cells[peer]?.notes ?? 0;
          return notes & (1 << (value - 1))
            ? change(state.cells, peer, { notes: notes & ~(1 << (value - 1)) })
            : null;
        })
      : [];
  return commit(state, compact([own, ...peers]));
}

function toggleNote(state: GameState, index: number, digit: number): GameState {
  const cell = state.cells[index];
  if (!cell || cell.given || cell.hint || cell.value !== 0) return state;
  return commit(
    state,
    compact([change(state.cells, index, { notes: cell.notes ^ (1 << (digit - 1)) })]),
  );
}

/**
 * Fills `index` with `digit` as a hint: replaces any player entry, locks the cell, clears that
 * digit from the notes of its peers and uses up one hint. Not recorded in the undo history.
 */
export function placeHint(state: GameState, index: number, digit: number): GameState {
  const cells = state.cells.slice();
  cells[index] = { value: digit, given: false, notes: 0, hint: true };
  const bit = 1 << (digit - 1);
  for (const peer of peersOf(index)) {
    const cell = cells[peer];
    if (cell && cell.notes & bit) cells[peer] = { ...cell, notes: cell.notes & ~bit };
  }
  return withStatus({ ...state, selected: index, hintsUsed: state.hintsUsed + 1 }, cells);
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
      if (state.notesMode) return toggleNote(state, state.selected, digit);
      return setValue(state, state.selected, digit, action.clearPeerNotes ?? true);
    }
    case 'erase': {
      if (state.selected === null) return state;
      const cell = state.cells[state.selected];
      if (cell && cell.value === 0) {
        return commit(state, compact([change(state.cells, state.selected, { notes: 0 })]));
      }
      return setValue(state, state.selected, 0, false);
    }
    case 'toggleNotesMode':
      return { ...state, notesMode: !state.notesMode };
    case 'undo': {
      const step = state.past[state.past.length - 1];
      if (!step) return state;
      return {
        ...replay(state, step, 'before'),
        past: state.past.slice(0, -1),
        future: [...state.future, step],
      };
    }
    case 'redo': {
      const step = state.future[state.future.length - 1];
      if (!step) return state;
      return {
        ...replay(state, step, 'after'),
        past: [...state.past, step],
        future: state.future.slice(0, -1),
      };
    }
  }
}

const MAX_NOTES = (1 << BOARD_SIZE) - 1;

function isInt(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function isCellState(value: unknown): value is { value: number; notes: number } {
  if (typeof value !== 'object' || value === null) return false;
  const { value: v, notes } = value as Record<string, unknown>;
  return isInt(v, 0, BOARD_SIZE) && isInt(notes, 0, MAX_NOTES);
}

function isHistory(value: unknown): value is HistoryStep[] {
  return (
    Array.isArray(value) &&
    value.length <= MAX_HISTORY &&
    value.every(
      (step: unknown) =>
        Array.isArray(step) &&
        step.length > 0 &&
        step.length <= CELL_COUNT &&
        step.every((item: unknown) => {
          if (typeof item !== 'object' || item === null) return false;
          const { index, before, after } = item as Record<string, unknown>;
          return isInt(index, 0, CELL_COUNT - 1) && isCellState(before) && isCellState(after);
        }),
    )
  );
}

/**
 * Rebuilds a game from untrusted stored data (for example parsed JSON), or returns null when it
 * is malformed or does not belong to `puzzle`. Only games still being played can be restored.
 */
export function restoreGame(puzzle: string, raw: unknown): GameState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const data = raw as Record<string, unknown>;
  const { cells, selected, notesMode, past, future } = data;
  // Records saved before hints existed have neither field.
  const hintsUsed = data.hintsUsed ?? 0;
  if (!isInt(hintsUsed, 0, HINT_LIMIT)) return null;
  if (data.puzzle !== puzzle || data.status !== 'playing') return null;
  if (!Array.isArray(cells) || cells.length !== CELL_COUNT) return null;
  if (selected !== null && !isInt(selected, 0, CELL_COUNT - 1)) return null;
  if (typeof notesMode !== 'boolean' || !isHistory(past) || !isHistory(future)) return null;

  let givens: number[];
  try {
    givens = parsePuzzle(puzzle);
  } catch {
    return null;
  }
  const restored: Cell[] = [];
  for (let i = 0; i < CELL_COUNT; i++) {
    const cell: unknown = cells[i];
    const given = givens[i] ?? 0;
    if (typeof cell !== 'object' || cell === null) return null;
    const { value, given: isGiven, notes } = cell as Record<string, unknown>;
    const hint = (cell as Record<string, unknown>).hint ?? false;
    if (!isInt(value, 0, BOARD_SIZE) || !isInt(notes, 0, MAX_NOTES)) return null;
    if (isGiven !== (given !== 0) || (given !== 0 && (value !== given || notes !== 0))) return null;
    // A hint fills a cell with a digit and nothing else; a given is never a hint.
    if (typeof hint !== 'boolean' || (hint && (given !== 0 || value === 0 || notes !== 0))) {
      return null;
    }
    restored.push({ value, given: given !== 0, notes, hint });
  }
  if (isSolved(restored.map((c) => c.value))) return null;
  return {
    puzzle,
    cells: restored,
    selected,
    status: 'playing',
    notesMode,
    past,
    future,
    hintsUsed,
  };
}
