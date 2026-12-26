import {
  char,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  primaryKey,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

/** Not read by the app today; kept because schema changes stay backward compatible. */

export const appMeta = pgTable('app_meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export const difficultyEnum = pgEnum('difficulty', ['easy', 'medium', 'hard', 'insane']);

/** Pre-generated puzzles. They are written by the generation script and only read by the API. */
export const puzzles = pgTable(
  'puzzles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    difficulty: difficultyEnum('difficulty').notNull(),
    /** Human-friendly number within the difficulty ("Hard #137"), in insertion order. */
    number: integer('number').notNull(),
    givens: char('givens', { length: 81 }).notNull(),
    solution: char('solution', { length: 81 }).notNull(),
    techniqueScore: integer('technique_score').notNull(),
    hardestTechnique: text('hardest_technique').notNull(),
    generatorVersion: integer('generator_version').notNull(),
    /** Canonical form of the puzzle (see `canonicalForm` in shared); unique to block near-duplicates. */
    canonicalHash: char('canonical_hash', { length: 81 }).notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('puzzles_difficulty_idx').on(table.difficulty),
    unique('puzzles_difficulty_number_unique').on(table.difficulty, table.number),
  ],
);

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** As typed at sign-up; unique whatever the case. */
    username: text('username').notNull(),
    passwordHash: text('password_hash').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    /** For the collection achievements. */
    themesTried: text('themes_tried')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** The calendar the player last used, so a backfill counts streaks as the app does. */
    timeZone: text('time_zone'),
  },
  (table) => [uniqueIndex('users_username_lower_unique').on(sql`lower(${table.username})`)],
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** SHA-256 of the cookie's token; the token itself is never stored. */
    tokenHash: char('token_hash', { length: 64 }).notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    userAgent: text('user_agent'),
  },
  (table) => [index('sessions_user_idx').on(table.userId)],
);

/** Attempt counters for rate limiting; a serverless function has no memory of its own. */
export const authLimits = pgTable('auth_limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull(),
  windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
});

export const gameStatusEnum = pgEnum('game_status', ['completed', 'abandoned', 'failed']);

/** Finished games of signed-in players. Statistics are worked out from these, never stored. */
export const games = pgTable(
  'games',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** The device's own id for the game, which makes saving it twice harmless. */
    clientGameId: text('client_game_id').notNull(),
    puzzleId: uuid('puzzle_id')
      .notNull()
      .references(() => puzzles.id),
    /** As they were when played; a later re-grade can move the puzzle. */
    difficulty: difficultyEnum('difficulty').notNull(),
    number: integer('number').notNull(),
    status: gameStatusEnum('status').notNull(),
    elapsedMs: integer('elapsed_ms').notNull(),
    mistakes: integer('mistakes').notNull(),
    hintsUsed: smallint('hints_used').notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('games_user_client_unique').on(table.userId, table.clientGameId),
    index('games_user_ended_idx').on(table.userId, table.endedAt),
  ],
);

/** Unlocked achievements of signed-in players. Only the server's own evaluation adds rows. */
export const userAchievements = pgTable(
  'user_achievements',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    code: text('achievement_code').notNull(),
    unlockedAt: timestamp('unlocked_at', { withTimezone: true }).notNull(),
    /** The device's id of the game that earned it, when one game did. */
    gameId: text('game_id'),
  },
  (table) => [primaryKey({ columns: [table.userId, table.code] })],
);

/** A signed-in player's settings, as their device last chose them. */
export const userPreferences = pgTable('user_preferences', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  settings: jsonb('settings').$type<Record<string, boolean | string>>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
});
