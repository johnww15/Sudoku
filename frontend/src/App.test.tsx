import { SAMPLE_PUZZLE } from '@sudoku/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from './App';
import { createMemoryStore, PlayedStoreContext } from './played';
import type { PlayedPuzzle, PlayedStore } from './played';

const PUZZLE_ID = '11111111-1111-4111-8111-111111111111';

function puzzleResponse(number = 7, difficulty = 'hard', id = PUZZLE_ID): Response {
  return Response.json({
    puzzles: [
      { id, difficulty, number, givens: SAMPLE_PUZZLE.puzzle, solution: SAMPLE_PUZZLE.solution },
    ],
  });
}

function renderApp(path = '/', store: PlayedStore = createMemoryStore()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <PlayedStoreContext.Provider value={store}>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </PlayedStoreContext.Provider>
    </QueryClientProvider>,
  );
  return store;
}

const fetchMock = vi.fn<(input: string) => Promise<Response>>();

beforeEach(() => {
  window.localStorage.clear();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function cell(row: number, col: number): HTMLElement {
  return screen.getByRole('button', { name: new RegExp(`^Row ${row}, column ${col},`) });
}

function solveWholeBoard() {
  for (let i = 0; i < 81; i++) {
    if (SAMPLE_PUZZLE.puzzle[i] !== '0') continue;
    fireEvent.click(cell(Math.floor(i / 9) + 1, (i % 9) + 1));
    fireEvent.click(
      screen.getByRole('button', { name: new RegExp(`^${SAMPLE_PUZZLE.solution[i]},`) }),
    );
  }
}

describe('home screen', () => {
  it('offers the four difficulties', () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    renderApp();
    for (const name of ['Easy', 'Medium', 'Hard', 'Insane']) {
      expect(screen.getByRole('button', { name: new RegExp(`^${name}`) })).toBeInTheDocument();
    }
  });

  it('starts a game of the chosen difficulty and shows its number', async () => {
    fetchMock.mockImplementation((input) =>
      Promise.resolve(input.startsWith('/api/puzzles') ? puzzleResponse() : Response.json({})),
    );
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: /^Hard/ }));
    expect(await screen.findByRole('heading', { name: 'Hard #7' })).toBeInTheDocument();
    const call = fetchMock.mock.calls.map(([url]) => url).find((url) => url.includes('/puzzles'));
    expect(call).toContain('difficulty=hard');
  });

  it('asks the server to avoid puzzles already completed', async () => {
    const played: PlayedPuzzle = { id: PUZZLE_ID, difficulty: 'hard', number: 3 };
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(9, 'hard', 'other')));
    renderApp('/', createMemoryStore([played]));
    fireEvent.click(await screen.findByRole('button', { name: /^Hard/ }));
    await screen.findByRole('heading', { name: 'Hard #9' });
    const urls = fetchMock.mock.calls.map(([url]) => decodeURIComponent(url));
    expect(urls.some((url) => url.includes(`exclude=${PUZZLE_ID}`))).toBe(true);
  });

  it('opens a specific puzzle by number', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(137)));
    renderApp();
    fireEvent.change(screen.getByLabelText('Difficulty'), { target: { value: 'hard' } });
    fireEvent.change(screen.getByLabelText('Puzzle number'), { target: { value: '137' } });
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(await screen.findByRole('heading', { name: 'Hard #137' })).toBeInTheDocument();
    const url = fetchMock.mock.calls.map(([u]) => u).find((u) => u.includes('number='));
    expect(url).toContain('number=137');
  });
});

describe('play screen', () => {
  it('shows a loading state straight away', () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    renderApp('/play?difficulty=easy');
    expect(screen.getByRole('status', { name: 'Loading puzzle' })).toBeInTheDocument();
  });

  it('shows a friendly error and recovers on retry', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(2, 'easy')));
    renderApp('/play?difficulty=easy');
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load a puzzle');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Easy #2' })).toBeInTheDocument();
  });

  it('sends unknown difficulties back home', () => {
    renderApp('/play?difficulty=nope');
    expect(screen.getByRole('heading', { name: 'Unknown difficulty' })).toBeInTheDocument();
  });

  it('records a completed puzzle and offers a disguised replay', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(7, 'hard')));
    const store = renderApp('/play?difficulty=hard');
    await screen.findByRole('heading', { name: 'Hard #7' });
    solveWholeBoard();
    await waitFor(async () => {
      expect(await store.list()).toEqual([{ id: PUZZLE_ID, difficulty: 'hard', number: 7 }]);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Replay this puzzle' }));
    expect(await screen.findByRole('heading', { name: 'Hard #7' })).toBeInTheDocument();
    const urls = fetchMock.mock.calls.map(([url]) => url);
    expect(urls.at(-1)).toContain('number=7');
    // The replay is shown through the disguise, so the givens no longer match the stored puzzle.
    const shown = Array.from(
      { length: 81 },
      (_, i) => cell(Math.floor(i / 9) + 1, (i % 9) + 1).textContent,
    ).join('|');
    const original = Array.from(SAMPLE_PUZZLE.puzzle, (d) => (d === '0' ? '' : d)).join('|');
    expect(shown).not.toBe(original);
  });
});
