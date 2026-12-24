import { gameReducer, placeHint } from '../game/game';
import type { GameAction, GameState } from '../game/game';
import { hintTarget } from '../hints/hints';

/** Everything the game accepts: board actions plus asking for a hint. */
export type SessionAction = GameAction | { type: 'hint'; pick: number };

/** Mistakes that end the game as failed when the "3 strikes" setting is on. */
export const STRIKE_LIMIT = 3;

/** The board plus the counters that live alongside it. */
export interface GameSession {
  game: GameState;
  /** Wrong digits placed so far. Counted when the digit goes in and never decreased, even by undo. */
  mistakes: number;
}

/**
 * True when `action` would place a digit that differs from the solution. Notes, erasing, moving,
 * givens and re-entering the digit already in the cell are never mistakes.
 */
export function isMistake(state: GameState, action: GameAction, solution: string): boolean {
  if (action.type !== 'enter' || state.notesMode || state.status !== 'playing') return false;
  const { selected } = state;
  if (selected === null || !Number.isInteger(action.digit)) return false;
  const cell = state.cells[selected];
  if (!cell || cell.given || cell.hint || cell.value === action.digit) return false;
  return solution[selected] !== String(action.digit);
}

/** A reducer over the board and its mistake count, bound to the puzzle's solution. */
export function createSessionReducer(solution: string) {
  return (session: GameSession, action: SessionAction): GameSession => {
    if (action.type === 'hint') {
      const target = hintTarget(session.game, solution, action.pick);
      if (target === null) return session;
      const digit = Number(solution[target]);
      return { ...session, game: placeHint(session.game, target, digit) };
    }
    const game = gameReducer(session.game, action);
    if (action.type === 'reset') return { game, mistakes: 0 };
    const mistake = game !== session.game && isMistake(session.game, action, solution);
    return { game, mistakes: session.mistakes + (mistake ? 1 : 0) };
  };
}
