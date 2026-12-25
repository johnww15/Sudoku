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

  it('apply cleanly and record the schema version the health check reports', async () => {
    expect(await checkDatabase(database.db)).toEqual({ schemaVersion: '1' });
  });
});
