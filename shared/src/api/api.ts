import { z } from 'zod';
import { DIFFICULTY_ORDER } from '../engine/grader/grader';

export const PUZZLES_MAX_COUNT = 10;
export const PUZZLES_MAX_EXCLUDE = 200;

/** Query string of `GET /api/puzzles`. */
export const puzzleQuerySchema = z
  .object({
    difficulty: z.enum(DIFFICULTY_ORDER as [string, ...string[]]),
    /** How many puzzles to return (default 1). */
    count: z.coerce.number().int().min(1).max(PUZZLES_MAX_COUNT).default(1),
    /** Comma-separated ids of puzzles the player has already seen; they are avoided where possible. */
    exclude: z
      .string()
      .optional()
      .transform((value) => (value ? value.split(',') : []))
      .pipe(z.array(z.uuid()).max(PUZZLES_MAX_EXCLUDE)),
    /** Fetch one specific puzzle by its number within the difficulty (for replays). */
    number: z.coerce.number().int().min(1).optional(),
  })
  .refine(
    (query) => query.number === undefined || (query.count === 1 && query.exclude.length === 0),
    {
      message: 'number cannot be combined with count or exclude',
      path: ['number'],
    },
  );

export type PuzzleQuery = z.infer<typeof puzzleQuerySchema>;

/** A puzzle as sent to the client. `solution` is included so the client can check moves offline. */
export interface PuzzleDto {
  id: string;
  difficulty: string;
  number: number;
  givens: string;
  solution: string;
}

export interface PuzzlesResponse {
  puzzles: PuzzleDto[];
}
