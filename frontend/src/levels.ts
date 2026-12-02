import { DIFFICULTY_ORDER } from '@sudoku/shared';
import type { Difficulty } from '@sudoku/shared';

export const LEVEL_INFO: Record<Difficulty, { label: string; blurb: string }> = {
  easy: { label: 'Easy', blurb: 'Relaxed. Spot the obvious digits.' },
  medium: { label: 'Medium', blurb: 'Needs pairs and a little patience.' },
  hard: { label: 'Hard', blurb: 'Advanced patterns required.' },
  insane: { label: 'Insane', blurb: 'Only for the stubborn.' },
};

export function parseDifficulty(value: string | null): Difficulty | null {
  return DIFFICULTY_ORDER.find((level) => level === value) ?? null;
}

export function randomSeed(): number {
  return 1 + Math.floor(Math.random() * 2 ** 31);
}
