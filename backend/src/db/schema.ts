import {
  char,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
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
