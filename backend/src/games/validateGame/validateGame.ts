import { finishedGameSchema } from '@sudoku/shared/api';
import type { FinishedGame } from '@sudoku/shared/api';

/** A deliberately generous floor: nobody fills a cell in half a second for a whole puzzle. */
const MIN_MS_PER_CELL = 500;
const CLOCK_SLACK_MS = 24 * 60 * 60 * 1000;

export type Validation =
  { ok: true; game: FinishedGame } | { ok: false; id: string; reason: string };

const idOf = (value: unknown): string => {
  const id = (value as { id?: unknown } | null)?.id;
  return typeof id === 'string' ? id.slice(0, 100) : '';
};

/**
 * A sanity check on a game from a device, not anti-cheat. `givens` maps each known puzzle id to
 * its grid, which says how many cells the player had to fill.
 */
export function validateGame(
  value: unknown,
  givens: ReadonlyMap<string, string>,
  now: number = Date.now(),
): Validation {
  const reject = (reason: string): Validation => ({ ok: false, id: idOf(value), reason });
  const parsed = finishedGameSchema.safeParse(value);
  if (!parsed.success) return reject(parsed.error.issues[0]?.message ?? 'The game is not valid.');
  const game = parsed.data;
  const grid = givens.get(game.puzzleId);
  if (grid === undefined) return reject('Unknown puzzle.');
  if (game.endedAt > now + CLOCK_SLACK_MS) return reject('The game ends in the future.');
  const toFill = [...grid].filter((cell) => cell === '0').length - game.hintsUsed;
  if (game.status === 'completed' && game.elapsedMs < toFill * MIN_MS_PER_CELL) {
    return reject('The time is not believable.');
  }
  return { ok: true, game };
}
