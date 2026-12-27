import { describe, expect, it } from 'vitest';
import type { AchievementStore } from '../../achievements/achievementStore/achievementStore';
import { createApp } from '../../app/app';
import type { GameStore } from '../../games/gameStore/gameStore';
import type { PreferenceStore } from '../../preferences/preferenceStore/preferenceStore';
import type { AccountStore } from '../accountStore/accountStore';

const game = {
  id: 'g1',
  puzzleId: '00000000-0000-4000-8000-000000000001',
  difficulty: 'easy' as const,
  number: 1,
  status: 'completed' as const,
  elapsedMs: 60_000,
  mistakes: 0,
  hintsUsed: 0,
  endedAt: 0,
};

const app = createApp({
  checkDatabase: () => Promise.resolve({ schemaVersion: '7' }),
  puzzles: { pick: () => Promise.resolve([]), byNumber: () => Promise.resolve(null) },
  accounts: {
    findSession: () => Promise.resolve({ id: 'u1', username: 'player_one' }),
    countAttempt: () => Promise.resolve(1),
  } as unknown as AccountStore,
  games: { list: () => Promise.resolve([game]) } as unknown as GameStore,
  achievements: {
    list: () => Promise.resolve([{ code: 'first-win', unlockedAt: 0 }]),
    profile: () => Promise.resolve({ themesTried: ['dark'], timeZone: 'Asia/Singapore' }),
  } as unknown as AchievementStore,
  preferences: {
    get: () => Promise.resolve({ settings: { theme: 'dark' }, updatedAt: 1 }),
  } as unknown as PreferenceStore,
});

describe('export', () => {
  it('gives a signed-in player a file of everything held about them', async () => {
    const response = await app.request('/api/me/export', { headers: { Cookie: 'session=t' } });

    expect(response.headers.get('content-disposition')).toContain('sudoku-data.json');
    expect(await response.json()).toMatchObject({
      username: 'player_one',
      timeZone: 'Asia/Singapore',
      themesTried: ['dark'],
      preferences: { settings: { theme: 'dark' } },
      achievements: [{ code: 'first-win' }],
      games: [game],
    });
  });

  it('gives a guest nothing', async () => {
    expect((await app.request('/api/me/export')).status).toBe(401);
  });
});
