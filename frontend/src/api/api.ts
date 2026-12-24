import type { Difficulty } from '@sudoku/shared';
import type { PuzzleDto, PuzzlesResponse } from '@sudoku/shared/api';

/** Mirrors the server's cap on `exclude`. */
const MAX_EXCLUDE = 200;

async function requestPuzzle(params: URLSearchParams): Promise<PuzzleDto> {
  const response = await fetch(`/api/puzzles?${params.toString()}`);
  if (!response.ok) throw new Error(`The puzzle service answered ${response.status}`);
  const body = (await response.json()) as PuzzlesResponse;
  const puzzle = body.puzzles[0];
  if (!puzzle) throw new Error('The puzzle service returned no puzzle');
  return puzzle;
}

/** A puzzle of the given difficulty, avoiding the ids in `exclude` while unseen ones remain. */
export function fetchNewPuzzle(
  difficulty: Difficulty,
  exclude: readonly string[],
): Promise<PuzzleDto> {
  const params = new URLSearchParams({ difficulty });
  if (exclude.length > 0) params.set('exclude', exclude.slice(-MAX_EXCLUDE).join(','));
  return requestPuzzle(params);
}

export function fetchPuzzleByNumber(difficulty: Difficulty, number: number): Promise<PuzzleDto> {
  return requestPuzzle(new URLSearchParams({ difficulty, number: String(number) }));
}
