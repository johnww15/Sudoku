import {
  char,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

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
