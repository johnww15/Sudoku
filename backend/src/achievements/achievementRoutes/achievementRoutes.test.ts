import { ACHIEVEMENTS, computeMetrics, evaluate } from '@sudoku/shared';
import type { AchievementsResponse, FinishedGame } from '@sudoku/shared/api';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app/app';
import type { AccountStore } from '../../auth/accountStore/accountStore';
import type { GameStore } from '../../games/gameStore/gameStore';
import { createMemoryAchievementStore } from '../../testing/memoryAchievementStore/memoryAchievementStore';
import { backfillAchievements } from '../award/award';

const puzzleId = '3f1c2b9a-6d1e-4f7a-9c2d-1b2a3c4d5e6f';

function setup() {
  const saved = new Map<string, FinishedGame>();
  const games: GameStore = {
    puzzleGivens: () => Promise.resolve(new Map([[puzzleId, '0'.repeat(81)]])),
    save(_userId, finished) {
      for (const game of finished) if (!saved.has(game.id)) saved.set(game.id, game);
      return Promise.resolve();
    },
    list: () => Promise.resolve([...saved.values()]),
    count: () => Promise.resolve(saved.size),
    completedPuzzleIds: () => Promise.resolve([]),
  };
  // Only the session lookup is used here: any cookie belongs to "Player".
  const accounts = {
    countAttempt: () => Promise.resolve(1),
    findSession: () => Promise.resolve({ id: 'u1', username: 'Player' }),
  } as unknown as AccountStore;
  const achievements = createMemoryAchievementStore();
  const app = createApp({
    checkDatabase: () => Promise.resolve({ schemaVersion: '6' }),
    puzzles: { pick: () => Promise.resolve([]), byNumber: () => Promise.resolve(null) },
    accounts,
    games,
    achievements: achievements.store,
  });
  const post = (path: string, body: unknown, cookie = 'session=x') =>
    app.request(`/api/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify(body),
    });
  const reconcile = async (patch: object = {}) => {
    const response = await post('achievements', {
      username: 'player',
      timeZone: 'UTC',
      themesTried: [],
      unlocks: [],
      ...patch,
    });
    return (await response.json()) as AchievementsResponse;
  };
  return { app, post, reconcile, saved, games, achievements };
}

const game = (id: string): FinishedGame => ({
  id,
  puzzleId,
  difficulty: 'easy',
  number: 1,
  status: 'completed',
  elapsedMs: 100_000,
  mistakes: 0,
  hintsUsed: 0,
  endedAt: Date.UTC(2026, 11, 24, 20),
});

const codes = (list: { code: string }[]) => list.map((entry) => entry.code).sort();

describe('awarding on save', () => {
  it('returns what the app’s own engine would, once', async () => {
    const { post } = setup();
    const first = (await (
      await post('games', { username: 'player', games: [game('a')] })
    ).json()) as { unlocked: { code: string }[] };
    const metrics = computeMetrics({ games: [game('a')] });
    const predicted = evaluate(ACHIEVEMENTS, metrics, new Set());
    expect(codes(first.unlocked)).toEqual(codes(predicted));
    expect(codes(first.unlocked)).toContain('first-win');

    const again = await post('games', { username: 'player', games: [game('a')] });
    expect(await again.json()).toMatchObject({ unlocked: [] });
  });
});

describe('/api/achievements', () => {
  it('shows the unlocks and how far along the others are', async () => {
    const { app, post } = setup();
    await post('games', { username: 'player', games: [game('a')] });
    const response = await app.request('/api/achievements', { headers: { Cookie: 'session=x' } });
    const body = (await response.json()) as AchievementsResponse;
    expect(codes(body.unlocks)).toContain('first-win');
    expect(body.progress['ten-wins']).toBe(1);
  });

  it('gives nothing for a claim the games do not back up', async () => {
    const { reconcile } = setup();
    const body = await reconcile({ unlocks: [{ code: 'hundred-wins', unlockedAt: 1 }] });
    expect(body.unlocks).toEqual([]);
  });

  it('keeps the earlier date when the device unlocked first', async () => {
    const { post, reconcile } = setup();
    await post('games', { username: 'player', games: [game('a')] });
    const body = await reconcile({ unlocks: [{ code: 'first-win', unlockedAt: 1000 }] });
    expect(body.unlocks.filter((entry) => entry.code === 'first-win')).toEqual([
      { code: 'first-win', unlockedAt: 1000 },
    ]);
    const later = await reconcile({ unlocks: [{ code: 'first-win', unlockedAt: 2000 }] });
    expect(later.unlocks).toEqual(body.unlocks);
  });

  it('counts the themes tried, ignoring made-up ones', async () => {
    const { reconcile, achievements } = setup();
    const body = await reconcile({ themesTried: ['light', 'dark', 'nonsense'] });
    expect(body.progress['all-themes']).toBeDefined();
    expect((await achievements.store.profile('u1')).themesTried).toEqual(['light', 'dark']);
  });

  it('refuses guests and another account’s device', async () => {
    const { post } = setup();
    const sync = { username: 'player', timeZone: 'UTC', themesTried: [], unlocks: [] };
    expect((await post('achievements', sync, '')).status).toBe(401);
    expect((await post('achievements', { ...sync, username: 'other' })).status).toBe(403);
  });
});

describe('backfill', () => {
  it('awards what a changed catalogue now grants, and nothing the second time', async () => {
    const { saved, games, achievements } = setup();
    saved.set('a', game('a'));
    const stores = { games, achievements: achievements.store };
    const first = await backfillAchievements(stores);
    expect(first).toMatchObject({ players: 1, awarded: { 'first-win': 1 } });
    expect(await backfillAchievements(stores)).toEqual({ players: 1, awarded: {} });
  });
});
