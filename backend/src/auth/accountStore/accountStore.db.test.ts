import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase } from '../../testing/testDatabase/testDatabase';
import type { TestDatabase } from '../../testing/testDatabase/testDatabase';
import { createAccountStore } from './accountStore';
import type { AccountStore } from './accountStore';

const hour = 60 * 60 * 1000;

describe('account store on Postgres', () => {
  let database: TestDatabase;
  let store: AccountStore;

  beforeAll(async () => {
    database = await createTestDatabase();
    store = createAccountStore(() => database.db);
  });
  afterAll(() => database?.close());

  it('keeps usernames unique whatever their case', async () => {
    const made = await store.createUser('Player_One', 'hash');
    expect(made).toMatchObject({ username: 'Player_One' });
    expect(await store.createUser('player_one', 'other')).toBeNull();
    expect(await store.findUser('PLAYER_ONE')).toMatchObject({ passwordHash: 'hash' });
    expect(await store.findUser('nobody')).toBeNull();
  });

  it('finds a session until it expires or is deleted', async () => {
    const user = await store.createUser('sessions', 'hash');
    const userId = user?.id ?? '';
    const live = 'a'.repeat(64);
    const stale = 'b'.repeat(64);
    const session = { userId, userAgent: null };
    await store.createSession({
      ...session,
      tokenHash: stale,
      expiresAt: new Date(Date.now() - 1),
    });
    await store.createSession({
      ...session,
      tokenHash: live,
      expiresAt: new Date(Date.now() + hour),
    });

    expect(await store.findSession(live)).toMatchObject({ username: 'sessions' });
    expect(await store.findSession(stale)).toBeNull();
    await store.deleteSession(live);
    expect(await store.findSession(live)).toBeNull();
  });

  it('ends all of one account’s sessions and no one else’s', async () => {
    const mine = await store.createUser('everywhere', 'hash');
    const theirs = await store.createUser('bystander', 'hash');
    const expiresAt = new Date(Date.now() + hour);
    for (const [userId, letter] of [
      [mine?.id ?? '', 'c'],
      [mine?.id ?? '', 'd'],
      [theirs?.id ?? '', 'e'],
    ] as const) {
      await store.createSession({
        userId,
        tokenHash: letter.repeat(64),
        expiresAt,
        userAgent: null,
      });
    }

    await store.deleteUserSessions(mine?.id ?? '');

    expect(await store.findSession('c'.repeat(64))).toBeNull();
    expect(await store.findSession('d'.repeat(64))).toBeNull();
    expect(await store.findSession('e'.repeat(64))).toMatchObject({ username: 'bystander' });
  });

  it('counts attempts within a window and starts again after it', async () => {
    expect(await store.countAttempt('k', hour)).toBe(1);
    expect(await store.countAttempt('k', hour)).toBe(2);
    expect(await store.countAttempt('other', hour)).toBe(1);
    await new Promise((done) => setTimeout(done, 20));
    expect(await store.countAttempt('k', 10)).toBe(1);
    await store.clearAttempts('k');
    expect(await store.countAttempt('k', hour)).toBe(1);
  });
});
