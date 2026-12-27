import type { Difficulty } from '@sudoku/shared';

/** Every screen's address, so a route is never typed out as a string in two places. */
export const ROUTES = {
  home: '/',
  play: '/play',
  stats: '/stats',
  settings: '/settings',
  appearance: '/appearance',
  achievements: '/achievements',
  account: '/account',
  about: '/about',
} as const;

/** The address of a game: a fresh one, or a specific puzzle number (optionally with a replay seed). */
export function playPath(difficulty: Difficulty, number?: number, seed?: number): string {
  const params = new URLSearchParams({ difficulty });
  if (number !== undefined) params.set('number', String(number));
  if (seed !== undefined) params.set('seed', String(seed));
  return `${ROUTES.play}?${params.toString()}`;
}
