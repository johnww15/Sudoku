import type { StatsGame } from '../progress/stats/stats';

/** Builders for the game histories the achievement tests measure. */
export const DAY = 86_400_000;

/** Midday UTC on a fixed date; day numbers come from the local calendar, so tests pass dayOf. */
export const BASE = Date.UTC(2026, 0, 1, 12);

export const dayOf = (ms: number) => Math.floor(ms / DAY);

/** Stats options pinned far past BASE, so a streak is never cut short by "today". */
export const OPTIONS = { now: BASE + 400 * DAY, dayOf };

let counter = 0;

/** One finished game, a win with a mistake and a hint unless overridden. */
export function game(overrides: Partial<StatsGame> = {}): StatsGame {
  counter++;
  return {
    id: `g${counter}`,
    difficulty: 'easy',
    status: 'completed',
    elapsedMs: 600_000,
    mistakes: 1,
    hintsUsed: 1,
    endedAt: BASE + counter * 60_000,
    ...overrides,
  };
}

/** `count` games alike. */
export const many = (count: number, overrides: Partial<StatsGame> = {}) =>
  Array.from({ length: count }, () => game(overrides));
