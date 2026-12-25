import { sql } from 'drizzle-orm';
import type { Database } from '../db/db';

export interface DatabaseStatus {
  /** How many migrations have been applied, or null when none ever have. */
  schemaVersion: string | null;
}

/** Proves the database is reachable and reports which schema it has. */
export async function checkDatabase(db: Database): Promise<DatabaseStatus> {
  // Drizzle records every migration it applies in this table.
  const probe = await db.execute<{ migrated: boolean }>(
    sql`select to_regclass('drizzle.__drizzle_migrations') is not null as migrated`,
  );
  if (probe.rows[0]?.migrated !== true) return { schemaVersion: null };

  const applied = await db.execute<{ count: string }>(
    sql`select count(*) as count from drizzle.__drizzle_migrations`,
  );
  return { schemaVersion: applied.rows[0]?.count ?? null };
}
