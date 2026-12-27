import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase } from '../../testing/testDatabase/testDatabase';
import type { TestDatabase } from '../../testing/testDatabase/testDatabase';
import { games, puzzles, sessions, userAchievements, userPreferences } from '../../db/schema';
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

  it('removes everything filed under a deleted account, and only that', async () => {
    const mine = (await store.createUser('leaving', 'hash'))?.id ?? '';
    const theirs = (await store.createUser('staying', 'hash'))?.id ?? '';
    const [puzzle] = await database.db
      .insert(puzzles)
      .values({
        difficulty: 'easy',
        number: 1,
        givens: '0'.repeat(81),
        solution: '1'.repeat(81),
        techniqueScore: 1,
        hardestTechnique: 'single',
        generatorVersion: 1,
        canonicalHash: '2'.repeat(81),
      })
      .returning({ id: puzzles.id });
    for (const [userId, letter] of [
      [mine, 'f'],
      [theirs, '0'],
    ] as const) {
      await store.createSession({
        userId,
        tokenHash: letter.repeat(64),
        expiresAt: new Date(Date.now() + hour),
        userAgent: null,
      });
      await database.db.insert(games).values({
        userId,
        clientGameId: 'g1',
        puzzleId: puzzle?.id ?? '',
        difficulty: 'easy',
        number: 1,
        status: 'completed',
        elapsedMs: 1000,
        mistakes: 0,
        hintsUsed: 0,
        endedAt: new Date(),
      });
      await database.db
        .insert(userAchievements)
        .values({ userId, code: 'first-win', unlockedAt: new Date() });
      await database.db
        .insert(userPreferences)
        .values({ userId, settings: {}, updatedAt: new Date() });
    }

    await store.deleteUser(mine);

    for (const table of [sessions, games, userAchievements, userPreferences]) {
      const owners = await database.db.select({ userId: table.userId }).from(table);
      expect(owners.map((row) => row.userId)).not.toContain(mine);
      expect(owners.map((row) => row.userId)).toContain(theirs);
    }
    expect(await store.findUser('leaving')).toBeNull();
    expect(await store.findUser('staying')).not.toBeNull();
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
