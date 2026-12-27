import type { Preferences, PreferencesResponse } from '@sudoku/shared/api';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app/app';
import type { AccountStore } from '../../auth/accountStore/accountStore';

function setup() {
  let held: Preferences | null = null;
  // Only the session lookup is used here: any cookie belongs to "Player".
  const accounts = {
    countAttempt: () => Promise.resolve(1),
    findSession: () => Promise.resolve({ id: 'u1', username: 'Player' }),
  } as unknown as AccountStore;
  const app = createApp({
    checkDatabase: () => Promise.resolve({ schemaVersion: '7' }),
    puzzles: { pick: () => Promise.resolve([]), byNumber: () => Promise.resolve(null) },
    accounts,
    preferences: {
      get: () => Promise.resolve(held),
      put(_userId, next) {
        if (!held || next.updatedAt > held.updatedAt) held = next;
        return Promise.resolve(held);
      },
    },
  });
  const put = (body: object, headers: Record<string, string> = {}) =>
    app.request('/api/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: 'session=x', ...headers },
      body: JSON.stringify({
        username: 'player',
        settings: { theme: 'dark' },
        updatedAt: 100,
        ...body,
      }),
    });
  const read = async (response: Response) => (await response.json()) as PreferencesResponse;
  return { app, put, read };
}

describe('preferences', () => {
  it('keeps the later choice and returns it', async () => {
    const { app, put, read } = setup();
    await put({ updatedAt: 200 });
    const older = await read(await put({ settings: { theme: 'light' }, updatedAt: 100 }));
    expect(older.preferences).toEqual({ settings: { theme: 'dark' }, updatedAt: 200 });
    const stored = await read(
      await app.request('/api/preferences', { headers: { Cookie: 'session=x' } }),
    );
    expect(stored).toEqual(older);
  });

  it('does not let a clock running ahead win for ever', async () => {
    const { put, read } = setup();
    const { preferences } = await read(await put({ updatedAt: Date.now() + 1_000_000_000 }));
    expect(preferences?.updatedAt).toBeLessThanOrEqual(Date.now());
  });

  it('refuses signed-out, cross-site, other-account and unreadable requests', async () => {
    const { app, put } = setup();
    expect((await app.request('/api/preferences')).status).toBe(401);
    expect((await put({}, { Cookie: '' })).status).toBe(401);
    expect((await put({}, { 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403);
    expect((await put({ username: 'someone' })).status).toBe(403);
    expect((await put({ settings: { theme: ['dark'] } })).status).toBe(400);
  });
});
