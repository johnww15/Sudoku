import { CELL_COUNT } from '../board/board';
import { applyStep, createState, hasContradiction, isComplete } from '../../engine/state';
import { findNextStep } from '../../engine/human-solver';
import { HINT_LIMIT } from '../game/game';
import type { GameState } from '../game/game';

/** Upper bound on deductions looked at while searching for a cell to reveal. */
const MAX_SEARCH_STEPS = CELL_COUNT * 10;

/**
 * The cell a hint would fill, or null when no hint can be given (none left, game over, or the
 * selected cell cannot take one).
 *
 * A selected cell is used when it is empty or holds a wrong digit; if it is a given, an earlier
 * hint, or already correct the hint is refused so it is not wasted. With nothing selected the
 * cell comes from the simplest technique that places a digit, working from the correct digits on
 * the board only, and otherwise from `pick` (a number in [0, 1)) among the cells still wrong.
 */
export function hintTarget(state: GameState, solution: string, pick: number): number | null {
  if (state.status !== 'playing' || state.hintsUsed >= HINT_LIMIT) return null;
  if (solution.length !== CELL_COUNT) return null;

  const needsHint = (index: number): boolean => {
    const cell = state.cells[index];
    return !!cell && !cell.given && !cell.hint && cell.value !== Number(solution[index]);
  };
  if (state.selected !== null) return needsHint(state.selected) ? state.selected : null;

  // Wrong entries count as empty: a hint must not build on a mistake.
  const grid = state.cells.map((cell, index) => (needsHint(index) ? 0 : cell.value));
  const board = createState(grid);
  for (let steps = 0; steps < MAX_SEARCH_STEPS; steps++) {
    if (isComplete(board) || hasContradiction(board)) break;
    const step = findNextStep(board);
    if (!step) break;
    const placement = step.placements.find(({ cell }) => needsHint(cell));
    if (placement) return placement.cell;
    applyStep(board, step);
  }

  const open: number[] = [];
  for (let index = 0; index < CELL_COUNT; index++) if (needsHint(index)) open.push(index);
  return open[Math.min(open.length - 1, Math.floor(pick * open.length))] ?? null;
}
