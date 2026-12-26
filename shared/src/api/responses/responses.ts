import * as z from 'zod/mini';
import { DIFFICULTY_ORDER } from '../../engine/grader/grader';

/**
 * Response bodies. The API builds its answers to these types and the client checks what it receives
 * against them. Unknown fields are dropped, not rejected, so the API can add to a response without
 * breaking an installed app that has not updated yet (see SPEC 11).
 *
 * Written with `zod/mini` and kept apart from the request schemas because the app ships this file.
 */
export const puzzleSchema = z.object({
  id: z.string().check(z.minLength(1)),
  difficulty: z.enum(DIFFICULTY_ORDER),
  number: z.int().check(z.minimum(1)),
  /** 81 cells, row by row, with 0 for an empty one. */
  givens: z.string().check(z.regex(/^[0-9]{81}$/)),
  /** Included so the client can check moves offline. */
  solution: z.string().check(z.regex(/^[1-9]{81}$/)),
});

export type PuzzleDto = z.infer<typeof puzzleSchema>;

export const puzzlesResponseSchema = z.object({ puzzles: z.array(puzzleSchema) });

export type PuzzlesResponse = z.infer<typeof puzzlesResponseSchema>;

/** A status report, not an error: an unhealthy API answers 503 with this same shape. */
export const healthResponseSchema = z.object({
  ok: z.boolean(),
  app: z.string(),
  db: z.enum(['ok', 'error']),
  schemaVersion: z.optional(z.nullable(z.string())),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const userSchema = z.object({ username: z.string() });

export type UserDto = z.infer<typeof userSchema>;

/** `GET /api/me`, and the answer to registering or logging in. `user` is null for a guest. */
export const meResponseSchema = z.object({ user: z.nullable(userSchema) });

export type MeResponse = z.infer<typeof meResponseSchema>;

export type ApiErrorCode =
  | 'invalid_query'
  | 'invalid_input'
  | 'invalid_credentials'
  | 'username_taken'
  | 'rate_limited'
  | 'forbidden'
  | 'not_found'
  | 'unavailable'
  | 'internal';

/**
 * The body of every error response. `code` is read as any string, so a new code does not break
 * an older client.
 */
export const errorResponseSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});

export type ErrorResponse = z.infer<typeof errorResponseSchema>;

/** A finished game as the account holds it; the app's game records have the same shape. */
export const gameSchema = z.object({
  id: z.string(),
  puzzleId: z.string(),
  difficulty: z.enum(DIFFICULTY_ORDER),
  number: z.int(),
  status: z.enum(['completed', 'abandoned', 'failed']),
  elapsedMs: z.int(),
  mistakes: z.int(),
  hintsUsed: z.int(),
  hintFree: z.boolean(),
  /** Milliseconds since the epoch. */
  endedAt: z.int(),
});

export type GameDto = z.infer<typeof gameSchema>;

export const unlockSchema = z.object({ code: z.string(), unlockedAt: z.int() });

/** `GET` and `POST /api/achievements`: everything the account holds. */
export const achievementsResponseSchema = z.object({
  unlocks: z.array(unlockSchema),
  /** How far along each achievement is, by code, never past its target. */
  progress: z.record(z.string(), z.number()),
  /** Those this request unlocked. */
  unlocked: z.array(unlockSchema),
});

export type AchievementsResponse = z.infer<typeof achievementsResponseSchema>;

/** `POST /api/games` and `/api/games/import`: which games are now safely in the account. */
export const saveGamesResponseSchema = z.object({
  accepted: z.array(z.string()),
  rejected: z.array(z.object({ id: z.string(), reason: z.string() })),
  /** Achievements these games unlocked on the account. */
  unlocked: z._default(z.array(unlockSchema), []),
});

export type SaveGamesResponse = z.infer<typeof saveGamesResponseSchema>;

const nullableTime = z.nullable(z.number());
const bestTimes = z.object({ overall: nullableTime, hintFree: nullableTime });

/** `GET /api/stats`: the statistics and the games they were worked out from, newest first. */
export const statsResponseSchema = z.object({
  stats: z.object({
    played: z.int(),
    won: z.int(),
    failed: z.int(),
    abandoned: z.int(),
    winRate: z.nullable(z.number()),
    best: z.object({ easy: bestTimes, medium: bestTimes, hard: bestTimes, insane: bestTimes }),
    streak: z.object({ current: z.int(), longest: z.int() }),
  }),
  games: z.array(gameSchema),
});

export type StatsResponse = z.infer<typeof statsResponseSchema>;

/** `GET` and `PUT /api/preferences`: what the account holds, or null when it holds nothing. */
export const preferencesResponseSchema = z.object({
  preferences: z.nullable(
    z.object({
      settings: z.record(z.string(), z.union([z.boolean(), z.string()])),
      updatedAt: z.int(),
    }),
  ),
});

export type PreferencesResponse = z.infer<typeof preferencesResponseSchema>;
