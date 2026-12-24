import { eq, sql } from 'drizzle-orm';
import type { Database } from '../db/db';
import { SCHEMA_VERSION_KEY, appMeta } from '../db/schema';

export interface DatabaseStatus {
  /** The migrated schema version, or null when migrations have not been applied yet. */
  schemaVersion: string | null;
}

/** Proves the database is reachable and reports the schema version if it exists. */
export async function checkDatabase(db: Database): Promise<DatabaseStatus> {
  const probe = await db.execute<{ has_meta: boolean }>(
    sql`select to_regclass('public.app_meta') is not null as has_meta`,
  );
  if (probe.rows[0]?.has_meta !== true) return { schemaVersion: null };

  const [row] = await db
    .select({ value: appMeta.value })
    .from(appMeta)
    .where(eq(appMeta.key, SCHEMA_VERSION_KEY));
  return { schemaVersion: row?.value ?? null };
}
