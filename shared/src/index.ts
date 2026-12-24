export * from './progress/achievements';
export * from './game/board';
export * from './engine/bits';
export * from './engine/generator';
export * from './engine/grader';
export * from './engine/human-solver';
export * from './engine/solver';
export * from './engine/state';
export * from './engine/symmetry';
export * from './testing/fixtures/sample-puzzle';
export * from './game/game';
export * from './game/highlights';
export * from './game/hints';
export * from './game/rules';
export * from './game/session';
export * from './progress/stats';
export * from './theme/theme';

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
