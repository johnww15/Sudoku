import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSettings, loadUpdatedAt } from '../../settings/settings/settings';
import { PreferencesSync } from './PreferencesSync';

let held: { settings: Record<string, string>; updatedAt: number } | null;
let user: { username: string } | null;
const requests: { method: string; body: unknown }[] = [];

beforeEach(() => {
  window.localStorage.clear();
  requests.length = 0;
  held = null;
  user = { username: 'Player' };
  vi.stubGlobal('fetch', (url: string, init?: { method?: string; body?: string }) => {
    if (url === '/api/me') return Promise.resolve(Response.json({ user }));
    requests.push({ method: init?.method ?? 'GET', body: JSON.parse(init?.body ?? 'null') });
    return Promise.resolve(Response.json({ preferences: held }));
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const chosen = (theme: string, updatedAt: number) => {
  window.localStorage.setItem(
    'sudoku.settings',
    JSON.stringify({ version: 2, settings: { theme }, updatedAt }),
  );
};

function renderSync() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PreferencesSync />
    </QueryClientProvider>,
  );
}

describe('preferences sync', () => {
  it('gives a fresh device the account’s settings', async () => {
    held = { settings: { theme: 'dark', palette: 'ocean' }, updatedAt: 500 };
    renderSync();
    await waitFor(() => {
      expect(loadSettings(window.localStorage)).toMatchObject({ theme: 'dark', palette: 'ocean' });
    });
    expect(loadUpdatedAt(window.localStorage)).toBe(500);
    expect(requests[0]?.method).toBe('GET');
  });

  it('offers this device’s choices and keeps them when they are newest', async () => {
    chosen('amoled', 900);
    held = { settings: { theme: 'amoled' }, updatedAt: 900 };
    renderSync();
    await waitFor(() => {
      expect(requests).toHaveLength(1);
    });
    expect(requests[0]).toMatchObject({
      method: 'PUT',
      body: { username: 'Player', updatedAt: 900, settings: { theme: 'amoled' } },
    });
    expect(loadSettings(window.localStorage).theme).toBe('amoled');
  });

  it('takes a newer choice made elsewhere', async () => {
    chosen('amoled', 900);
    held = { settings: { theme: 'light' }, updatedAt: 1000 };
    renderSync();
    await waitFor(() => {
      expect(loadSettings(window.localStorage).theme).toBe('light');
    });
  });

  it('asks nothing of the server for a guest', async () => {
    user = null;
    chosen('dark', 900);
    renderSync();
    await new Promise((done) => setTimeout(done, 20));
    expect(requests).toHaveLength(0);
    expect(loadSettings(window.localStorage).theme).toBe('dark');
  });
});
