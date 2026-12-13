export * from './achievements';
export * from './board';
export * from './engine/bits';
export * from './engine/generator';
export * from './engine/grader';
export * from './engine/human-solver';
export * from './engine/solver';
export * from './engine/state';
export * from './engine/symmetry';
export * from './fixtures/sample-puzzle';
export * from './game';
export * from './highlights';
export * from './hints';
export * from './rules';
export * from './session';
export * from './stats';
export * from './theme';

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
