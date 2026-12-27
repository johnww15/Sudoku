import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AchievementStore } from '../achievements/achievementStore/achievementStore';
import type { AccountStore } from '../auth/accountStore/accountStore';
import type { GameStore } from '../games/gameStore/gameStore';
import type { PreferenceStore } from '../preferences/preferenceStore/preferenceStore';
import type { PuzzleStore } from '../routes/puzzles/puzzles';
import { createApp } from './app';
import { LIMITS } from './rateLimit';

const PUZZLES: PuzzleStore = {
  pick: () => Promise.resolve([]),
  byNumber: () => Promise.resolve(null),
};

/** Signed in as "Player"; every store past the account is never reached by these requests. */
function setup(puzzles: PuzzleStore = PUZZLES) {
  const attempts = new Map<string, number>();
  const deleteUserSessions = vi.fn(() => Promise.resolve());
  const accounts = {
    findSession: () => Promise.resolve({ id: 'u1', username: 'Player' }),
    deleteUserSessions,
    countAttempt: (key: string) => {
      attempts.set(key, (attempts.get(key) ?? 0) + 1);
      return Promise.resolve(attempts.get(key) ?? 0);
    },
  } as unknown as AccountStore;
  const app = createApp({
    checkDatabase: () => Promise.resolve({ schemaVersion: '7' }),
    puzzles,
    accounts,
    games: { completedPuzzleIds: () => Promise.resolve([]) } as unknown as GameStore,
    achievements: {} as AchievementStore,
    preferences: {} as PreferenceStore,
  });
  const send = (
    path: string,
    body: string,
    headers: Record<string, string> = {},
    method = 'POST',
  ) =>
    app.request(`/api/${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Cookie: 'session=x', ...headers },
      body,
    });
  return { app, send, deleteUserSessions };
}

const WRITES = [
  ['POST', 'auth/register'],
  ['POST', 'auth/login'],
  ['POST', 'games'],
  ['POST', 'games/import'],
  ['POST', 'achievements'],
  ['PUT', 'preferences'],
] as const;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('malformed input', () => {
  it.each(WRITES)('%s /api/%s answers 400', async (method, path) => {
    const { send } = setup();
    for (const body of ['not json', '{}', '[]', 'null']) {
      expect((await send(path, body, {}, method)).status, body).toBe(400);
    }
  });

  it('answers 400 to a query it cannot read', async () => {
    const { app } = setup();
    const cookie = { headers: { Cookie: 'session=x' } };
    expect((await app.request(`/api/stats?timeZone=${'x'.repeat(101)}`, cookie)).status).toBe(400);
    expect((await app.request('/api/puzzles?difficulty=none')).status).toBe(400);
  });
});

describe('requests from other sites', () => {
  const out = (headers: Record<string, string>) => setup().send('auth/logout-all', '{}', headers);

  it('refuses them, whether the browser names the site or only the origin', async () => {
    expect((await out({ 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403);
    expect((await out({ 'Sec-Fetch-Site': 'same-site' })).status).toBe(403);
    expect((await out({ Origin: 'https://evil.example', Host: 'sudoku.example' })).status).toBe(
      403,
    );
    expect((await out({ Origin: 'null', Host: 'sudoku.example' })).status).toBe(403);
    expect((await out({ 'Content-Type': 'text/plain' })).status).toBe(403);
  });

  it('allows the app’s own', async () => {
    expect((await out({ 'Sec-Fetch-Site': 'same-origin' })).status).toBe(200);
    expect((await out({ Origin: 'https://sudoku.example', Host: 'sudoku.example' })).status).toBe(
      200,
    );
  });
});

describe('log out everywhere', () => {
  it('ends every session of the account and clears this cookie', async () => {
    const { send, deleteUserSessions } = setup();
    const response = await send('auth/logout-all', '{}');
    expect(response.status).toBe(200);
    expect(deleteUserSessions).toHaveBeenCalledWith('u1');
    expect(response.headers.get('set-cookie')).toMatch(/session=; Max-Age=0/);
  });
});

describe('rate limits', () => {
  it('limits puzzle fetches from one address, not from others', async () => {
    const { app } = setup({ ...PUZZLES, pick: () => Promise.resolve([]) });
    const fetchFrom = (ip: string) =>
      app.request('/api/puzzles?difficulty=easy', { headers: { 'x-real-ip': ip } });
    for (let sent = 0; sent < LIMITS.puzzlesByAddress.max; sent++) await fetchFrom('1.1.1.1');
    expect((await fetchFrom('1.1.1.1')).status).toBe(429);
    expect((await fetchFrom('2.2.2.2')).status).toBe(200);
  });

  it('limits one account’s writes across the endpoints', async () => {
    const { send } = setup();
    for (let sent = 0; sent < LIMITS.writesByAccount.max; sent++) await send('games', '{}');
    expect((await send('achievements', '{}')).status).toBe(429);
    expect((await send('preferences', '{}', {}, 'PUT')).status).toBe(429);
    expect((await send('games/import', '{}')).status).toBe(429);
  });
});

describe('answers and logs', () => {
  it('sends security headers', async () => {
    const { headers } = await setup().app.request('/api/health');
    expect(headers.get('content-security-policy')).toContain("default-src 'none'");
    expect(headers.get('strict-transport-security')).toContain('max-age=63072000');
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect(headers.get('x-frame-options')).toBe('DENY');
  });

  it('keeps a failed query’s parameters out of the answer and the log', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const secret = 'select * from sessions -- params: 0123abc';
    const { app } = setup({
      ...PUZZLES,
      pick: () =>
        Promise.reject(
          new Error(secret, { cause: Object.assign(new Error(secret), { code: '57014' }) }),
        ),
    });
    const response = await app.request('/api/puzzles?difficulty=easy', {
      headers: { Cookie: 'session=x' },
    });
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('0123abc');
    expect(logged.mock.calls.flat().join()).not.toContain('0123abc');
    expect(logged.mock.calls.flat().join()).toContain('"code":"57014"');
  });
});
