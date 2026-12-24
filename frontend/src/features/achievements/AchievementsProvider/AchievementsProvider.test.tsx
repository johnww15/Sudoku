import { SAMPLE_PUZZLE } from '@sudoku/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../../App/App';
import { createMemoryRecordStore, RecordStoreContext } from '../../persistence/records/records';
import type { GameRecord } from '../../persistence/records/records';
import { createMemoryGameStore, GameStoreContext } from '../../persistence/saved/saved';
import { AchievementStoreContext, createMemoryAchievementStore } from '../store';
import type { AchievementStore } from '../store';

const PUZZLE_ID = '22222222-2222-4222-8222-222222222222';

function record(overrides: Partial<GameRecord> = {}): GameRecord {
  return {
    id: `r${Math.random()}`,
    puzzleId: 'p',
    difficulty: 'easy',
    number: 1,
    status: 'completed',
    elapsedMs: 600_000,
    mistakes: 0,
    hintsUsed: 0,
    hintFree: true,
    endedAt: Date.now(),
    ...overrides,
  };
}

function renderApp(
  path: string,
  achievements: AchievementStore,
  records = createMemoryRecordStore(),
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AchievementStoreContext.Provider value={achievements}>
        <GameStoreContext.Provider value={createMemoryGameStore()}>
          <RecordStoreContext.Provider value={records}>
            <MemoryRouter initialEntries={[path]}>
              <AppRoutes />
            </MemoryRouter>
          </RecordStoreContext.Provider>
        </GameStoreContext.Provider>
      </AchievementStoreContext.Provider>
    </QueryClientProvider>,
  );
}

const fetchMock = vi.fn<(input: string) => Promise<Response>>();
beforeEach(() => {
  window.localStorage.clear();
  fetchMock.mockReset();
  fetchMock.mockImplementation(() =>
    Promise.resolve(
      Response.json({
        puzzles: [
          {
            id: PUZZLE_ID,
            difficulty: 'easy',
            number: 4,
            givens: SAMPLE_PUZZLE.puzzle,
            solution: SAMPLE_PUZZLE.solution,
          },
        ],
      }),
    ),
  );
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function solveWholeBoard() {
  for (let i = 0; i < 81; i++) {
    if (SAMPLE_PUZZLE.puzzle[i] !== '0') continue;
    fireEvent.click(
      screen.getByRole('button', {
        name: new RegExp(`^Row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1},`),
      }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: new RegExp(`^${SAMPLE_PUZZLE.solution[i]},`) }),
    );
  }
}

describe('unlocking while playing', () => {
  it('lists what a first win unlocked on the completion screen and keeps it', async () => {
    const store = createMemoryAchievementStore({
      themesTried: ['light', 'dark', 'amoled', 'high-contrast'],
    });
    renderApp('/play?difficulty=easy', store);
    await screen.findByText('Puzzle #4');
    solveWholeBoard();
    const panel = await screen.findByRole('region', { name: 'Achievements unlocked' });
    expect(within(panel).getByText('First win')).toBeInTheDocument();
    // Hint-free and flawless, since nothing was used or got wrong.
    expect(within(panel).getByText('On your own')).toBeInTheDocument();
    expect(within(panel).getByText('Flawless')).toBeInTheDocument();
    const saved = await store.load();
    expect(saved.unlocks.map((entry) => entry.code)).toEqual(
      expect.arrayContaining(['first-win', 'hint-free-win', 'flawless']),
    );
    expect(saved.unlocks.every((entry) => entry.gameId !== null)).toBe(true);
  });

  it('does not award a hint-free achievement for a win that used a hint', async () => {
    const store = createMemoryAchievementStore({
      themesTried: ['light', 'dark', 'amoled', 'high-contrast'],
    });
    renderApp('/play?difficulty=easy', store);
    await screen.findByText('Puzzle #4');
    fireEvent.click(screen.getByRole('button', { name: /^Hint/ }));
    solveWholeBoard();
    const panel = await screen.findByRole('region', { name: 'Achievements unlocked' });
    expect(within(panel).getByText('First win')).toBeInTheDocument();
    expect(within(panel).queryByText('On your own')).not.toBeInTheDocument();
  });

  it('never repeats an achievement already unlocked', async () => {
    const store = createMemoryAchievementStore({
      unlocks: [{ code: 'first-win', unlockedAt: 1, gameId: 'old' }],
    });
    renderApp('/play?difficulty=easy', store);
    await screen.findByText('Puzzle #4');
    solveWholeBoard();
    await screen.findByRole('heading', { name: 'Solved!' });
    expect(screen.queryByText('First win')).not.toBeInTheDocument();
    const saved = await store.load();
    expect(saved.unlocks.filter((entry) => entry.code === 'first-win')).toHaveLength(1);
  });
});

describe('toast', () => {
  it(
    'appears when a theme completes the collection, does not block input and goes away',
    { timeout: 10_000 },
    async () => {
      const store = createMemoryAchievementStore({ themesTried: ['light', 'dark', 'amoled'] });
      window.localStorage.setItem(
        'sudoku.settings',
        JSON.stringify({ version: 2, settings: { theme: 'high-contrast' } }),
      );
      renderApp('/', store);
      const toast = await screen.findByText('Window shopper');
      const stack = toast.closest('[role="status"]');
      expect(stack).toBeInTheDocument();
      // The home screen is still usable underneath.
      expect(screen.getByRole('button', { name: /^Easy/ })).toBeEnabled();
      await waitFor(
        () => {
          expect(screen.queryByText('Window shopper')).not.toBeInTheDocument();
        },
        { timeout: 6000 },
      );
    },
  );
});

describe('achievements page', () => {
  it('shows unlocked, locked with progress, and hidden states', async () => {
    const records = createMemoryRecordStore(Array.from({ length: 4 }, () => record()));
    const store = createMemoryAchievementStore({
      unlocks: [{ code: 'first-win', unlockedAt: Date.UTC(2026, 0, 5), gameId: 'g' }],
      themesTried: ['light'],
    });
    renderApp('/achievements', store, records);
    expect(await screen.findByText('First win')).toBeInTheDocument();
    expect(screen.getByText(/^Unlocked /)).toBeInTheDocument();

    // Progress toward 10 wins, with 4 of them done.
    const ten = screen.getByText('Getting the hang of it').closest('li') as HTMLElement;
    expect(within(ten).getByText('4 of 10')).toBeInTheDocument();
    const bar = within(ten).getByRole('progressbar');
    expect(bar).toHaveAttribute('max', '10');
    expect(bar).toHaveAttribute('value', '4');

    // Secret achievements hide their name and description until unlocked.
    expect(screen.queryByText('Perfectionist')).not.toBeInTheDocument();
    expect(screen.queryByText(/10 puzzles with no mistakes and no hints/)).not.toBeInTheDocument();
    expect(screen.getAllByText('Hidden achievement').length).toBeGreaterThan(0);
  });

  it('reveals a hidden achievement once it is unlocked', async () => {
    const store = createMemoryAchievementStore({
      unlocks: [{ code: 'perfectionist', unlockedAt: 1, gameId: 'g' }],
    });
    renderApp('/achievements', store);
    expect(await screen.findByText('Perfectionist')).toBeInTheDocument();
    expect(screen.getByText(/no mistakes and no hints/)).toBeInTheDocument();
  });

  it('is reachable from home', async () => {
    renderApp('/', createMemoryAchievementStore());
    fireEvent.click(await screen.findByRole('button', { name: 'Achievements' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Achievements' })).toBeInTheDocument();
    });
  });
});
