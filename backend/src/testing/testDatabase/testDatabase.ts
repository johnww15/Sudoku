import { resolve } from 'node:path';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import type { Database } from '../../db/db';
import * as schema from '../../db/schema';

const MIGRATIONS = resolve(import.meta.dirname, '../../../drizzle');
const LOCAL_HOSTS: readonly string[] = ['localhost', '127.0.0.1'];

/**
 * The database tests erase everything, so they accept only a local database whose name ends in
 * `_test`. They read `TEST_DATABASE_URL`, never `DATABASE_URL`, which may point at real data.
 */
export function testDatabaseUrl(value: string | undefined): string {
  if (!value) {
    throw new Error('TEST_DATABASE_URL is not set. See "Database tests" in the README.');
  }
  const url = new URL(value);
  // pg lets `host` in the query string override the one in the address.
  const overridden = url.searchParams.has('host');
  if (overridden || !LOCAL_HOSTS.includes(url.hostname) || !url.pathname.endsWith('_test')) {
    throw new Error('TEST_DATABASE_URL must be a local database whose name ends in "_test".');
  }
  return value;
}

export interface TestDatabase {
  db: Database;
  close(): Promise<void>;
}

/** Empties the test database, then applies every migration to it from nothing. */
export async function createTestDatabase(): Promise<TestDatabase> {
  const pool = new Pool({ connectionString: testDatabaseUrl(process.env.TEST_DATABASE_URL) });
  const db = drizzle(pool, { schema });
  await db.execute(sql`drop schema if exists public cascade`);
  await db.execute(sql`drop schema if exists drizzle cascade`);
  await db.execute(sql`create schema public`);
  await migrate(db, { migrationsFolder: MIGRATIONS });
  return { db, close: () => pool.end() };
}
