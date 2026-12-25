import { z } from 'zod';
import { DIFFICULTY_ORDER } from '../engine/grader/grader';

import {
  GAMES_MAX_BATCH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PUZZLES_MAX_COUNT,
  PUZZLES_MAX_EXCLUDE,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  USERNAME_PATTERN,
} from './limits';

export * from './limits';
export * from './responses/responses';

/** Query string of `GET /api/puzzles`. */
export const puzzleQuerySchema = z
  .object({
    difficulty: z.enum(DIFFICULTY_ORDER),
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

const USERNAME_RULE = `Usernames are ${USERNAME_MIN_LENGTH} to ${USERNAME_MAX_LENGTH} letters, numbers or underscores.`;
const PASSWORD_RULE = `Passwords are ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters.`;

/** Body of `POST /api/auth/register`. The messages never repeat what was sent. */
export const registerBodySchema = z.object({
  username: z
    .string(USERNAME_RULE)
    .min(USERNAME_MIN_LENGTH, USERNAME_RULE)
    .max(USERNAME_MAX_LENGTH, USERNAME_RULE)
    .regex(USERNAME_PATTERN, USERNAME_RULE),
  password: z
    .string(PASSWORD_RULE)
    .min(PASSWORD_MIN_LENGTH, PASSWORD_RULE)
    .max(PASSWORD_MAX_LENGTH, PASSWORD_RULE),
});

/** Body of `POST /api/auth/login`. Only sizes are checked: the rules may change after sign-up. */
export const loginBodySchema = z.object({
  username: z.string().min(1).max(USERNAME_MAX_LENGTH),
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});

const MAX_ELAPSED_MS = 7 * 24 * 60 * 60 * 1000;

/** One finished game sent to the account. `id` is the device's own, which makes retries harmless. */
export const finishedGameSchema = z.object({
  id: z.string().min(1).max(100),
  puzzleId: z.uuid('Unknown puzzle.'),
  difficulty: z.enum(DIFFICULTY_ORDER, 'Unknown difficulty.'),
  number: z.int().min(1).max(1_000_000),
  status: z.enum(['completed', 'abandoned', 'failed'], 'Unknown result.'),
  elapsedMs: z.int().min(0).max(MAX_ELAPSED_MS, 'The time is not believable.'),
  mistakes: z.int().min(0).max(10_000),
  hintsUsed: z.int().min(0).max(3, 'A game has at most three hints.'),
  endedAt: z.int().min(0),
});

export type FinishedGame = z.infer<typeof finishedGameSchema>;

/**
 * Body of both save endpoints. `username` says whose games these are, so a queue left by one
 * player is never filed under another who has since signed in. Games are checked one at a time.
 */
export const saveGamesBodySchema = z.object({
  username: z.string(),
  games: z.array(z.unknown()).min(1).max(GAMES_MAX_BATCH),
});
