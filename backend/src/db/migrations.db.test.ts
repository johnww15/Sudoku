import journal from '../../drizzle/meta/_journal.json' with { type: 'json' };
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkDatabase } from '../routes/health';
import { createTestDatabase } from '../testing/testDatabase/testDatabase';
import type { TestDatabase } from '../testing/testDatabase/testDatabase';

describe('migrations on an empty database', () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createTestDatabase();
  });
  afterAll(() => database?.close());

  it('apply cleanly and are all counted by the health check', async () => {
    expect(await checkDatabase(database.db)).toEqual({
      schemaVersion: String(journal.entries.length),
    });
  });
});
