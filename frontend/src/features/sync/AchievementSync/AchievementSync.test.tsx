import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../../App/App';
import { AchievementStoreContext, createMemoryAchievementStore } from '../../achievements/store';
import type { AchievementStore } from '../../achievements/store';
import { createMemoryRecordStore, RecordStoreContext } from '../../persistence/records/records';
import { AchievementSync } from './AchievementSync';

const THEMES = ['light', 'dark', 'amoled', 'high-contrast'];

/** What the stubbed account holds: a first win, and ten-wins progress from another device. */
let account: { unlocked: { code: string; unlockedAt: number }[] };
let user: { username: string } | null;
const sentBodies: unknown[] = [];

beforeEach(() => {
  window.localStorage.clear();
  sentBodies.length = 0;
  account = { unlocked: [] };
  user = { username: 'Player' };
  vi.stubGlobal('fetch', (url: string, init?: { body?: string }) => {
    if (url === '/api/me') return Promise.resolve(Response.json({ user }));
    sentBodies.push(JSON.parse(init?.body ?? 'null'));
    return Promise.resolve(
      Response.json({
        unlocks: [{ code: 'first-win', unlockedAt: Date.UTC(2026, 0, 5) }],
        progress: { 'first-win': 1, 'ten-wins': 7 },
        unlocked: account.unlocked,
      }),
    );
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function renderPage(store: AchievementStore) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AchievementStoreContext.Provider value={store}>
        <RecordStoreContext.Provider value={createMemoryRecordStore()}>
          <MemoryRouter initialEntries={['/achievements']}>
            <AppRoutes>
              <AchievementSync />
            </AppRoutes>
          </MemoryRouter>
        </RecordStoreContext.Provider>
      </AchievementStoreContext.Provider>
    </QueryClientProvider>,
  );
}

describe('the account’s achievements', () => {
  it('show on a device that has none of its own, without being announced', async () => {
    const store = createMemoryAchievementStore({ themesTried: THEMES.slice(0, 1) });
    renderPage(store);
    expect(await screen.findByText(/^Unlocked /)).toBeInTheDocument();
    const ten = screen.getByText('Getting the hang of it').closest('li') as HTMLElement;
    expect(within(ten).getByText('7 of 10')).toBeInTheDocument();
    expect(screen.queryByText('Achievement unlocked')).not.toBeInTheDocument();
    // The guest list is left alone, so logging out leaves it as it was.
    expect((await store.load()).unlocks).toEqual([]);
  });

  it('announces one the account has just unlocked, and sends the device’s dates', async () => {
    account.unlocked = [{ code: 'first-win', unlockedAt: 1 }];
    const store = createMemoryAchievementStore({
      unlocks: [{ code: 'flawless', unlockedAt: 42, gameId: 'g' }],
      themesTried: THEMES.slice(0, 1),
    });
    renderPage(store);
    expect(await screen.findByText('Achievement unlocked')).toBeInTheDocument();
    expect(sentBodies[0]).toMatchObject({
      username: 'Player',
      unlocks: [{ code: 'flawless', unlockedAt: 42 }],
    });
  });

  it('are forgotten on this device once signed out', async () => {
    user = null;
    const store = createMemoryAchievementStore({
      themesTried: THEMES,
      account: {
        username: 'Player',
        unlocks: [{ code: 'first-win', unlockedAt: 1 }],
        progress: {},
      },
    });
    renderPage(store);
    await waitFor(async () => {
      expect((await store.load()).account).toBeUndefined();
    });
  });
});
