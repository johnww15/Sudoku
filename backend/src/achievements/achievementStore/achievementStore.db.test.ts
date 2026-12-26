import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAccountStore } from '../../auth/accountStore/accountStore';
import { createTestDatabase } from '../../testing/testDatabase/testDatabase';
import type { TestDatabase } from '../../testing/testDatabase/testDatabase';
import { createAchievementStore } from './achievementStore';
import type { AchievementStore } from './achievementStore';

describe('achievement store on Postgres', () => {
  let database: TestDatabase;
  let store: AchievementStore;
  let userId = '';

  beforeAll(async () => {
    database = await createTestDatabase();
    store = createAchievementStore(() => database.db);
    const accounts = createAccountStore(() => database.db);
    userId = (await accounts.createUser('one', 'hash'))?.id ?? '';
  });
  afterAll(() => database?.close());

  it('adds each unlock once, and only ever moves it earlier', async () => {
    const unlock = { code: 'first-win', unlockedAt: 5_000, gameId: 'a' };
    expect(await store.add(userId, [unlock])).toEqual([{ code: 'first-win', unlockedAt: 5_000 }]);
    expect(await store.add(userId, [{ ...unlock, unlockedAt: 9_000 }])).toEqual([]);
    await store.bringForward(userId, 'first-win', 8_000);
    await store.bringForward(userId, 'first-win', 2_000);
    await store.bringForward(userId, 'ten-wins', 1_000);
    expect(await store.list(userId)).toEqual([{ code: 'first-win', unlockedAt: 2_000 }]);
  });

  it('gathers themes and keeps the latest time zone', async () => {
    expect(await store.profile(userId)).toEqual({ themesTried: [], timeZone: null });
    await store.remember(userId, { themes: ['light'], timeZone: 'Asia/Singapore' });
    await store.remember(userId, { themes: ['light', 'dark'] });
    expect(await store.profile(userId)).toEqual({
      themesTried: ['light', 'dark'],
      timeZone: 'Asia/Singapore',
    });
    expect(await store.userIds()).toEqual([userId]);
  });
});
