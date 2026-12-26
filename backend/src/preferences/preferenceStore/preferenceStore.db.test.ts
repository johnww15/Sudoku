import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAccountStore } from '../../auth/accountStore/accountStore';
import { createTestDatabase } from '../../testing/testDatabase/testDatabase';
import type { TestDatabase } from '../../testing/testDatabase/testDatabase';
import { createPreferenceStore } from './preferenceStore';
import type { PreferenceStore } from './preferenceStore';

describe('preference store on Postgres', () => {
  let database: TestDatabase;
  let store: PreferenceStore;
  let userId = '';

  beforeAll(async () => {
    database = await createTestDatabase();
    store = createPreferenceStore(() => database.db);
    const accounts = createAccountStore(() => database.db);
    userId = (await accounts.createUser('one', 'hash'))?.id ?? '';
  });
  afterAll(() => database?.close());

  it('holds one set of settings, replaced only by a later one', async () => {
    expect(await store.get(userId)).toBeNull();
    const first = { settings: { theme: 'dark', leftHanded: true }, updatedAt: 5_000 };
    expect(await store.put(userId, first)).toEqual(first);
    expect(await store.put(userId, { settings: { theme: 'light' }, updatedAt: 4_000 })).toEqual(
      first,
    );
    const later = { settings: { theme: 'amoled' }, updatedAt: 6_000 };
    expect(await store.put(userId, later)).toEqual(later);
    expect(await store.get(userId)).toEqual(later);
  });
});
