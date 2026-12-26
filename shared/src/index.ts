export * from './progress/achievements/types';
export * from './progress/achievements/catalogue/catalogue';
export * from './progress/achievements/evaluate/evaluate';
export * from './progress/achievements/metrics/metrics';
export * from './gameplay/board/board';
export * from './engine/bits';
export * from './engine/generator/generator';
export * from './engine/grader/grader';
export * from './engine/human-solver';
export * from './engine/solver/solver';
export * from './engine/state';
export * from './engine/symmetry/symmetry';
export * from './testing/fixtures/sample-puzzle';
export * from './gameplay/game/game';
export * from './gameplay/restore/restore';
export * from './gameplay/highlights/highlights';
export * from './gameplay/hints/hints';
export * from './gameplay/rules/rules';
export * from './gameplay/session/session';
export * from './progress/stats/stats';
export * from './theme/theme';
export * from './theme/options';
export * from './theme/palettes';
export * from './theme/fonts';
export * from './theme/stylesheet';

export const APP_NAME = 'Sudoku';

export function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${ss}`;
  }
  return `${minutes}:${ss}`;
}
