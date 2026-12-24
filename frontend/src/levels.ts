import { DIFFICULTY_ORDER } from '@sudoku/shared';
import type { Difficulty } from '@sudoku/shared';

export const LEVEL_INFO: Record<Difficulty, { label: string; blurb: string }> = {
  easy: { label: 'Easy', blurb: 'Relaxed. Lots of digits to start from.' },
  medium: { label: 'Medium', blurb: 'Steady. Fewer clues, still no tricks.' },
  hard: { label: 'Hard', blurb: 'Needs pairs and pointing patterns.' },
  insane: { label: 'Insane', blurb: 'Triples, wings and fish. Only for the stubborn.' },
};

export function parseDifficulty(value: string | null): Difficulty | null {
  return DIFFICULTY_ORDER.find((level) => level === value) ?? null;
}

export function randomSeed(): number {
  return 1 + Math.floor(Math.random() * 2 ** 31);
}
