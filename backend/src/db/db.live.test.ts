import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { closeDatabase, getDatabase } from './db';
import { loadLocalEnv } from './env';
import { checkDatabase } from '../routes/health';

loadLocalEnv();

// Runs only when a database is configured (locally via .env.local); skipped in CI.
describe.skipIf(!process.env.DATABASE_URL)('live database', () => {
  afterAll(closeDatabase);

  it('connects through the pooled URL and reports the Postgres version', async () => {
    const result = await getDatabase().execute<{ version: string }>(sql`select version()`);
    expect(result.rows[0]?.version).toMatch(/^PostgreSQL/);
  });

  it('health check returns a schema version string or null', async () => {
    const { schemaVersion } = await checkDatabase(getDatabase());
    expect(schemaVersion === null || typeof schemaVersion === 'string').toBe(true);
  });
});
