import type { Difficulty } from '@sudoku/shared';

/** How many puzzles the scheduled job keeps stored per difficulty. */
export const POOL_TARGETS: Record<Difficulty, number> = {
  easy: 500,
  medium: 500,
  hard: 500,
  insane: 500,
};

/** The scheduled job fails (and GitHub emails the owner) if a pool ends a run below this. */
export const POOL_MINIMUM = 300;
