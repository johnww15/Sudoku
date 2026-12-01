import { pgTable, text } from 'drizzle-orm/pg-core';

export const SCHEMA_VERSION_KEY = 'schema_version';

export const appMeta = pgTable('app_meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
