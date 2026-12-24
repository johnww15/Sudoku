import { BOARD_SIZE, CELL_COUNT, parsePuzzle } from '../board/board';
import { HINT_LIMIT, MAX_HISTORY } from '../game/game';
import type { Cell, GameState, HistoryStep } from '../game/game';
import { isSolved } from '../rules/rules';

/**
 * Checking stored data before it becomes a game. Everything here treats its input as untrusted:
 * a saved game comes from the browser's storage, where another script or an older version of the
 * app may have written nonsense, so a value is used only once its shape and range are proven.
 */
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
