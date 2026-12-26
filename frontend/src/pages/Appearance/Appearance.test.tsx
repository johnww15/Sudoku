import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AchievementStoreContext,
  createMemoryAchievementStore,
} from '../../features/achievements/store';
import type { AchievementData } from '../../features/achievements/store';
import { useApplySettings } from '../../features/theme/useApplySettings/useApplySettings';
import { Appearance } from './Appearance';

const root = document.documentElement;
const DARK = '(prefers-color-scheme: dark)';

/** A controllable stand-in for the browser's media queries. */
function mockMedia(initial: Record<string, boolean>) {
  const state = { ...initial };
  const listeners = new Map<string, Set<() => void>>();
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return state[query] ?? false;
    },
    addEventListener: (_: string, fn: () => void) => {
      listeners.set(query, (listeners.get(query) ?? new Set()).add(fn));
    },
    removeEventListener: (_: string, fn: () => void) => listeners.get(query)?.delete(fn),
  }));
  return {
    set(query: string, matches: boolean) {
      state[query] = matches;
      act(() => {
        for (const fn of listeners.get(query) ?? []) fn();
      });
    },
  };
}

beforeEach(() => {
  window.localStorage.clear();
  for (const name of ['data-theme', 'data-palette', 'data-font']) root.removeAttribute(name);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function Harness() {
  useApplySettings();
  return <Appearance />;
}

function renderPage(data?: Partial<AchievementData>) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AchievementStoreContext.Provider value={createMemoryAchievementStore(data)}>
        <MemoryRouter initialEntries={['/appearance']}>
          <Harness />
        </MemoryRouter>
      </AchievementStoreContext.Provider>
    </QueryClientProvider>,
  );
}

const select = (name: string) => screen.getByRole('combobox', { name });
const choose = (name: string, value: string) => {
  fireEvent.change(select(name), { target: { value } });
};
const values = (name: string) =>
  within(select(name))
    .getAllByRole('option')
    .map((option) => option.getAttribute('value'));
const stored = () =>
  JSON.parse(window.localStorage.getItem('sudoku.settings') ?? '{}') as {
    settings: Record<string, unknown>;
    updatedAt: number;
  };

describe('the appearance screen', () => {
  it('switches theme, palette and font instantly and remembers them', () => {
    mockMedia({});
    renderPage();
    choose('Theme', 'amoled');
    choose('Colours', 'forest');
    choose('Font', 'lora');
    expect(root.dataset).toMatchObject({ theme: 'amoled', palette: 'forest', font: 'lora' });
    expect(stored().settings).toMatchObject({ theme: 'amoled', palette: 'forest', font: 'lora' });
    expect(stored().updatedAt).toBeGreaterThan(0);
  });

  it('offers every theme, at least six palettes and five fonts', () => {
    mockMedia({});
    renderPage();
    expect(values('Theme')).toEqual(['system', 'light', 'dark', 'high-contrast', 'amoled']);
    expect(values('Colours').length).toBeGreaterThanOrEqual(6);
    expect(values('Font').length).toBeGreaterThanOrEqual(5);
  });

  it('locks a reward, saying how to earn it', () => {
    mockMedia({});
    renderPage();
    expect(screen.getByRole('option', { name: /^Rose: locked\. Solve 10/ })).toBeDisabled();
    expect(screen.getByRole('option', { name: /^Gold: locked\. Play on 7/ })).toBeDisabled();
  });

  it.each<[string, Partial<AchievementData>]>([
    ['on this device', { unlocks: [{ code: 'ten-wins', unlockedAt: 1, gameId: null }] }],
    [
      'on the account',
      {
        account: {
          username: 'Player',
          unlocks: [{ code: 'ten-wins', unlockedAt: 1 }],
          progress: {},
        },
      },
    ],
  ])('opens a reward unlocked %s', async (_where, data) => {
    mockMedia({});
    renderPage(data);
    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'Rose' })).toBeEnabled();
    });
  });

  it('follows the device in System mode, and not otherwise', () => {
    const media = mockMedia({ [DARK]: false });
    renderPage();
    expect(select('Theme')).toHaveValue('system');
    media.set(DARK, true);
    expect(root.dataset.theme).toBe('dark');
    choose('Theme', 'light');
    media.set(DARK, false);
    media.set(DARK, true);
    expect(root.dataset.theme).toBe('light');
  });

  it('starts from stored settings after a reload', () => {
    mockMedia({});
    window.localStorage.setItem(
      'sudoku.settings',
      JSON.stringify({ version: 2, settings: { theme: 'high-contrast', font: 'inter' } }),
    );
    renderPage();
    expect(select('Theme')).toHaveValue('high-contrast');
    expect(select('Font')).toHaveValue('inter');
    expect(select('Colours')).toHaveValue('classic');
  });
});
