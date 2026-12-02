import { drizzle } from 'drizzle-orm/node-postgres';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export type Database = NodePgDatabase<typeof schema>;

/**
 * pg treats `sslmode=require` as `verify-full` and warns about it on every start.
 * Asking for `verify-full` explicitly keeps the behaviour and drops the warning.
 */
export function withVerifiedSsl(connectionString: string): string {
  return connectionString.replace(/([?&])sslmode=require(?=&|$)/, '$1sslmode=verify-full');
}

let instance: { pool: Pool; db: Database } | undefined;

/** One pooled client per process, created on first use from the pooled `DATABASE_URL`. */
export function getDatabase(): Database {
  return getInstance().db;
}

export function getDatabasePool(): Pool {
  return getInstance().pool;
}

function getInstance(): { pool: Pool; db: Database } {
  if (!instance) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error('DATABASE_URL is not set. Run `neon env pull` or set it in the environment.');
    }
    const pool = new Pool({ connectionString: withVerifiedSsl(url) });
    pool.on('error', (error) => {
      console.error('Postgres pool error:', error.message);
    });
    instance = { pool, db: drizzle(pool, { schema }) };
  }
  return instance;
}

export async function closeDatabase(): Promise<void> {
  if (instance) {
    const { pool } = instance;
    instance = undefined;
    await pool.end();
  }
}
