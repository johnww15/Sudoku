import type { Difficulty } from '@sudoku/shared';
import { PUZZLES_MAX_EXCLUDE } from '@sudoku/shared/limits';
import { puzzlesResponseSchema } from '@sudoku/shared/responses';
import type { PuzzleDto } from '@sudoku/shared/responses';

async function requestPuzzles(params: URLSearchParams): Promise<PuzzleDto[]> {
  const response = await fetch(`/api/puzzles?${params.toString()}`);
  if (!response.ok) throw new Error(`The puzzle service answered ${response.status}`);
  const body = puzzlesResponseSchema.parse(await response.json());
  return body.puzzles;
}

async function requestPuzzle(params: URLSearchParams): Promise<PuzzleDto> {
  const puzzle = (await requestPuzzles(params))[0];
  if (!puzzle) throw new Error('The puzzle service returned no puzzle');
  return puzzle;
}

function newPuzzleParams(difficulty: Difficulty, exclude: readonly string[]): URLSearchParams {
  const params = new URLSearchParams({ difficulty });
  if (exclude.length > 0) params.set('exclude', exclude.slice(-PUZZLES_MAX_EXCLUDE).join(','));
  return params;
}

/** A puzzle of the given difficulty, avoiding the ids in `exclude` while unseen ones remain. */
export function fetchNewPuzzle(
  difficulty: Difficulty,
  exclude: readonly string[],
): Promise<PuzzleDto> {
  return requestPuzzle(newPuzzleParams(difficulty, exclude));
}

/** Up to `count` puzzles at once, for playing later. */
export function fetchPuzzles(
  difficulty: Difficulty,
  count: number,
  exclude: readonly string[],
): Promise<PuzzleDto[]> {
  const params = newPuzzleParams(difficulty, exclude);
  params.set('count', String(count));
  return requestPuzzles(params);
}

export function fetchPuzzleByNumber(difficulty: Difficulty, number: number): Promise<PuzzleDto> {
  return requestPuzzle(new URLSearchParams({ difficulty, number: String(number) }));
}
