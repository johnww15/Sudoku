import type { FinishedGame } from '@sudoku/shared/api';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app/app';
import type { AccountStore } from '../../auth/accountStore/accountStore';
import type { GameStore } from '../gameStore/gameStore';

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
    completedPuzzleIds: () => Promise.resolve([puzzleId]),
  };
  // Only the session lookup is used here: any cookie belongs to "Player".
  const accounts = {
    countAttempt: () => Promise.resolve(1),
    findSession: () => Promise.resolve({ id: 'u1', username: 'Player' }),
  } as unknown as AccountStore;
  const pick = vi.fn(() => Promise.resolve([]));
  const app = createApp({
    checkDatabase: () => Promise.resolve({ schemaVersion: '5' }),
    puzzles: { pick, byNumber: () => Promise.resolve(null) },
    accounts,
    games,
  });
  const post = (path: string, body: unknown, cookie = 'session=x') =>
    app.request(`/api/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify(body),
    });
  return { app, post, saved, pick };
}

const game = (id: string, patch: Partial<FinishedGame> = {}): FinishedGame => ({
  id,
  puzzleId,
  difficulty: 'easy',
  number: 1,
  status: 'completed',
  elapsedMs: 100_000,
  mistakes: 0,
  hintsUsed: 0,
  endedAt: Date.UTC(2026, 11, 24, 20),
  ...patch,
});
const body = (...games: unknown[]) => ({ username: 'player', games });

describe('saving games', () => {
  it('stores a game once however often it is sent', async () => {
    const { post, saved } = setup();
    await post('games', body(game('a')));
    const response = await post('games', body(game('a')));
    expect(await response.json()).toEqual({ accepted: ['a'], rejected: [], unlocked: [] });
    expect(saved.size).toBe(1);
  });

  it('imports the good games and says why the others were not', async () => {
    const { post, saved } = setup();
    const response = await post('games/import', body(game('a'), game('b', { elapsedMs: 5 })));
    expect(await response.json()).toEqual({
      accepted: ['a'],
      rejected: [{ id: 'b', reason: 'The time is not believable.' }],
      unlocked: [],
    });
    expect(saved.size).toBe(1);
  });

  it('refuses a tampered game with a clear error', async () => {
    const { post } = setup();
    const response = await post('games', body(game('a', { hintsUsed: 9 })));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { message: 'A game has at most three hints.' },
    });
  });

  it('refuses guests, and games queued for another account', async () => {
    const { post, saved } = setup();
    expect((await post('games', body(game('a')), '')).status).toBe(401);
    const other = await post('games', { username: 'someone_else', games: [game('a')] });
    expect(other.status).toBe(403);
    expect(saved.size).toBe(0);
  });
});

describe('GET /api/stats', () => {
  it('counts days on the calendar of the player’s time zone', async () => {
    const { app, post } = setup();
    // Two games four hours apart: one day in London, two days in Singapore (UTC+8).
    await post(
      'games/import',
      body(
        game('a', { endedAt: Date.UTC(2026, 11, 20, 14) }),
        game('b', { endedAt: Date.UTC(2026, 11, 20, 18) }),
      ),
    );
    const longest = async (timeZone: string) => {
      const response = await app.request(`/api/stats?timeZone=${timeZone}`, {
        headers: { Cookie: 'session=x' },
      });
      return ((await response.json()) as { stats: { streak: { longest: number } } }).stats.streak
        .longest;
    };
    expect(await longest('Europe/London')).toBe(1);
    expect(await longest('Asia/Singapore')).toBe(2);
  });
});

describe('puzzles for a signed-in player', () => {
  it('also avoids the ones finished on other devices', async () => {
    const { app, pick } = setup();
    await app.request('/api/puzzles?difficulty=easy', { headers: { Cookie: 'session=x' } });
    expect(pick).toHaveBeenCalledWith(expect.objectContaining({ exclude: [puzzleId] }));
  });
});
