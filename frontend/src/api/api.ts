import type { Difficulty } from '@sudoku/shared';
import { PUZZLES_MAX_EXCLUDE } from '@sudoku/shared/limits';
import { puzzlesResponseSchema } from '@sudoku/shared/responses';
import type { PuzzleDto } from '@sudoku/shared/responses';

async function requestPuzzle(params: URLSearchParams): Promise<PuzzleDto> {
  const response = await fetch(`/api/puzzles?${params.toString()}`);
  if (!response.ok) throw new Error(`The puzzle service answered ${response.status}`);
  const body = puzzlesResponseSchema.parse(await response.json());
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
  if (exclude.length > 0) params.set('exclude', exclude.slice(-PUZZLES_MAX_EXCLUDE).join(','));
  return requestPuzzle(params);
}

export function fetchPuzzleByNumber(difficulty: Difficulty, number: number): Promise<PuzzleDto> {
  return requestPuzzle(new URLSearchParams({ difficulty, number: String(number) }));
}
