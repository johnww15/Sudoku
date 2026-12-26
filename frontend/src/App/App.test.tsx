import { createGame, gameReducer, SAMPLE_PUZZLE } from '@sudoku/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from './App';
import {
  createMemoryGameStore,
  GameStoreContext,
  SAVED_GAME_VERSION,
} from '../features/persistence/saved/saved';
import type { GameStore, SavedGame } from '../features/persistence/saved/saved';
import {
  createMemoryRecordStore,
  playedPuzzles,
  RecordStoreContext,
} from '../features/persistence/records/records';
import type { GameRecord, RecordStore } from '../features/persistence/records/records';

const PUZZLE_ID = '11111111-1111-4111-8111-111111111111';

function puzzleResponse(number = 7, difficulty = 'hard', id = PUZZLE_ID): Response {
  return Response.json({
    puzzles: [
      { id, difficulty, number, givens: SAMPLE_PUZZLE.puzzle, solution: SAMPLE_PUZZLE.solution },
    ],
  });
}

function renderApp(
  path = '/',
  gameStore: GameStore = createMemoryGameStore(),
  recordStore: RecordStore = createMemoryRecordStore(),
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <GameStoreContext.Provider value={gameStore}>
        <RecordStoreContext.Provider value={recordStore}>
          <MemoryRouter initialEntries={[path]}>
            <AppRoutes />
          </MemoryRouter>
        </RecordStoreContext.Provider>
      </GameStoreContext.Provider>
    </QueryClientProvider>,
  );
  return recordStore;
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

function puzzleRequests(): string[] {
  return fetchMock.mock.calls.map(([url]) => url).filter((url) => url.includes('/puzzles'));
}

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
    expect(await screen.findByText('Puzzle #7')).toBeInTheDocument();
    const call = fetchMock.mock.calls.map(([url]) => url).find((url) => url.includes('/puzzles'));
    expect(call).toContain('difficulty=hard');
  });

  it('asks the server to avoid puzzles already completed', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(9, 'hard', 'other')));
    renderApp(
      '/',
      createMemoryGameStore(),
      createMemoryRecordStore([record({ puzzleId: PUZZLE_ID, difficulty: 'hard', number: 3 })]),
    );
    fireEvent.click(await screen.findByRole('button', { name: /^Hard/ }));
    await screen.findByText('Puzzle #9');
    const urls = fetchMock.mock.calls.map(([url]) => decodeURIComponent(url));
    expect(urls.some((url) => url.includes(`exclude=${PUZZLE_ID}`))).toBe(true);
  });

  it('opens a specific puzzle by number', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(137)));
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: /^Go to puzzle/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Hard' }));
    fireEvent.change(screen.getByLabelText('Puzzle number'), { target: { value: '137' } });
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    // The number is on screen while still loading, so it is the request that has to be waited for.
    await waitFor(() => {
      expect(puzzleRequests()).toEqual([expect.stringContaining('number=137')]);
    });
    expect(puzzleRequests()[0]).toContain('difficulty=hard');
    expect(screen.getByText('Puzzle #137')).toBeInTheDocument();
  });

  it('keeps the puzzle picker behind a card, in place of the choices, until it is closed', () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    renderApp();
    expect(screen.queryByLabelText('Puzzle number')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Go to puzzle/ }));
    expect(screen.getByRole('form', { name: 'Go to puzzle' })).toHaveFocus();
    expect(screen.getByLabelText('Puzzle number')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Easy/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.queryByLabelText('Puzzle number')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Easy/ })).toBeInTheDocument();
  });

  it('will not go to a puzzle without a valid number', () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: /^Go to puzzle/ }));
    const go = screen.getByRole('button', { name: 'Go' });
    expect(go).toBeDisabled();
    for (const bad of ['0', '-3', '2.5', 'abc']) {
      fireEvent.change(screen.getByLabelText('Puzzle number'), { target: { value: bad } });
      expect(go).toBeDisabled();
    }
    fireEvent.change(screen.getByLabelText('Puzzle number'), { target: { value: '12' } });
    expect(go).toBeEnabled();
  });

  it('shows no server status on the home screen', () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    renderApp();
    expect(screen.queryByText(/API:|Checking API/)).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => url.includes('/health'))).toBe(false);
  });
});

describe('play screen', () => {
  it('shows a loading state straight away', () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    renderApp('/play?difficulty=easy');
    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Easy' })).toBeInTheDocument();
  });

  it('shows a friendly error and recovers on retry', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(2, 'easy')));
    renderApp('/play?difficulty=easy');
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load a puzzle');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Puzzle #2')).toBeInTheDocument();
  });

  it('shows the error screen for a malformed puzzle instead of playing it', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        Response.json({
          puzzles: [
            { id: PUZZLE_ID, difficulty: 'easy', number: 3, givens: '123', solution: '456' },
          ],
        }),
      ),
    );
    renderApp('/play?difficulty=easy');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('Puzzle #3')).not.toBeInTheDocument();
  });

  it('sends unknown difficulties back home', () => {
    renderApp('/play?difficulty=nope');
    expect(screen.getByRole('heading', { name: 'Unknown difficulty' })).toBeInTheDocument();
  });

  it('records a completed puzzle and offers a disguised replay', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(7, 'hard')));
    const records = renderApp('/play?difficulty=hard');
    await screen.findByText('Puzzle #7');
    solveWholeBoard();
    await waitFor(async () => {
      expect(playedPuzzles(await records.list())).toEqual([
        { id: PUZZLE_ID, difficulty: 'hard', number: 7 },
      ]);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Replay this puzzle' }));
    expect(await screen.findByText('Puzzle #7')).toBeInTheDocument();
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

function savedGame(overrides: Partial<SavedGame> = {}): SavedGame {
  const firstEmpty = SAMPLE_PUZZLE.puzzle.indexOf('0');
  const state = gameReducer(
    gameReducer(createGame(SAMPLE_PUZZLE.puzzle), { type: 'select', index: firstEmpty }),
    { type: 'enter', digit: 4 },
  );
  return {
    schemaVersion: SAVED_GAME_VERSION,
    difficulty: 'hard',
    id: PUZZLE_ID,
    number: 7,
    seed: null,
    puzzle: SAMPLE_PUZZLE.puzzle,
    solution: SAMPLE_PUZZLE.solution,
    state,
    elapsedMs: 65_000,
    mistakes: 1,
    ...overrides,
  };
}

describe('resuming a game', () => {
  it('keeps the same puzzle and moves after a refresh, without asking for a new puzzle', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(7, 'hard')));
    const games = createMemoryGameStore();
    renderApp('/play?difficulty=hard', games);
    await screen.findByText('Puzzle #7');
    fireEvent.click(cell(1, 3));
    fireEvent.click(screen.getByRole('button', { name: /^4,/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    cleanup(); // a refresh: everything in memory is gone, only the stored game remains
    renderApp('/play?difficulty=hard', games);
    expect(await screen.findByText('Puzzle #7')).toBeInTheDocument();
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, 4');
    expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('resumes the saved game for that difficulty without a request', async () => {
    const games = createMemoryGameStore(savedGame());
    renderApp('/play?difficulty=hard', games);
    expect(await screen.findByText('Puzzle #7')).toBeInTheDocument();
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, 4');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('starts fresh when the saved game is for another difficulty', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(2, 'easy', 'other')));
    renderApp('/play?difficulty=easy', createMemoryGameStore(savedGame()));
    expect(await screen.findByText('Puzzle #2')).toBeInTheDocument();
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, empty');
  });

  it('resumes a replay only with the same number and disguise seed', async () => {
    const games = createMemoryGameStore(savedGame({ seed: 99 }));
    renderApp('/play?difficulty=hard&number=7&seed=99', games);
    expect(await screen.findByText('Puzzle #7')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not offer a finished game for resume', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(7, 'hard')));
    const games = createMemoryGameStore();
    renderApp('/play?difficulty=hard', games);
    await screen.findByText('Puzzle #7');
    solveWholeBoard();
    await waitFor(async () => {
      expect(await games.load()).toBeNull();
    });
  });
});

describe('starting a game while one is in progress', () => {
  it('asks first, and cancelling keeps the saved game', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    const games = createMemoryGameStore(savedGame());
    renderApp('/', games);
    fireEvent.click(screen.getByRole('button', { name: /^Easy/ }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Hard #7 is unfinished');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(await games.load()).not.toBeNull();
    expect(puzzleRequests()).toHaveLength(0);
  });

  it('resumes the saved game from the prompt', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    renderApp('/', createMemoryGameStore(savedGame()));
    fireEvent.click(screen.getByRole('button', { name: /^Easy/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Resume it' }));
    expect(await screen.findByText('Puzzle #7')).toBeInTheDocument();
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, 4');
    expect(puzzleRequests()).toHaveLength(0);
  });

  it('discards the saved game and starts the new one when confirmed', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(2, 'easy', 'other')));
    renderApp('/', createMemoryGameStore(savedGame()));
    fireEvent.click(screen.getByRole('button', { name: /^Easy/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Start new game' }));
    expect(await screen.findByText('Puzzle #2')).toBeInTheDocument();
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, empty');
  });

  it('starts straight away when nothing is in progress', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(2, 'easy', 'other')));
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: /^Easy/ }));
    expect(await screen.findByText('Puzzle #2')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});

describe('game lifecycle', () => {
  it('shows a Resume card with the difficulty and time played', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    renderApp('/', createMemoryGameStore(savedGame()));
    const card = await screen.findByRole('button', { name: /^Resume/ });
    expect(card).toHaveTextContent('Hard #7');
    expect(card).toHaveTextContent('1:05');
  });

  it('shows no Resume card when nothing is in progress', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    renderApp();
    await screen.findByRole('button', { name: /^Easy/ });
    expect(screen.queryByRole('button', { name: /^Resume/ })).not.toBeInTheDocument();
  });

  it('restores the timer and mistakes of a resumed game', async () => {
    renderApp('/play?difficulty=hard', createMemoryGameStore(savedGame()));
    expect(await screen.findByText('Puzzle #7')).toBeInTheDocument();
    expect(screen.getByText('1:05')).toBeInTheDocument();
    expect(screen.getByText('1 mistake')).toBeInTheDocument();
  });

  it('records the old game as abandoned when a new one is started from home', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(2, 'easy', 'other')));
    const records = createMemoryRecordStore();
    renderApp('/', createMemoryGameStore(savedGame()), records);
    fireEvent.click(screen.getByRole('button', { name: /^Easy/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Start new game' }));
    await screen.findByText('Puzzle #2');
    expect(await records.list()).toEqual([
      expect.objectContaining({
        status: 'abandoned',
        puzzleId: PUZZLE_ID,
        difficulty: 'hard',
        number: 7,
        elapsedMs: 65_000,
        mistakes: 1,
      }),
    ]);
  });

  it('keeps no record when the prompt is cancelled', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    const records = createMemoryRecordStore();
    renderApp('/', createMemoryGameStore(savedGame()), records);
    fireEvent.click(screen.getByRole('button', { name: /^Easy/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(await records.list()).toEqual([]);
  });

  it('records the old game as abandoned when /play replaces it with another puzzle', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(2, 'easy', 'other')));
    const records = createMemoryRecordStore();
    const games = createMemoryGameStore(savedGame());
    renderApp('/play?difficulty=easy', games, records);
    await screen.findByText('Puzzle #2');
    await waitFor(async () => {
      expect(await records.list()).toHaveLength(1);
    });
    expect((await records.list())[0]).toMatchObject({ status: 'abandoned', number: 7 });
  });

  it('records a completed game with its time and mistakes', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(7, 'hard')));
    const records = createMemoryRecordStore();
    renderApp('/play?difficulty=hard', createMemoryGameStore(), records);
    await screen.findByText('Puzzle #7');
    solveWholeBoard();
    await waitFor(async () => {
      expect(await records.list()).toHaveLength(1);
    });
    expect((await records.list())[0]).toMatchObject({
      status: 'completed',
      puzzleId: PUZZLE_ID,
      mistakes: 0,
    });
  });

  it('saves the timer and mistakes with the game', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(7, 'hard')));
    const games = createMemoryGameStore();
    renderApp('/play?difficulty=hard', games);
    await screen.findByText('Puzzle #7');
    fireEvent.click(cell(1, 3));
    const wrong = SAMPLE_PUZZLE.solution[2] === '9' ? '1' : '9';
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${wrong},`) }));
    await waitFor(async () => {
      expect(await games.load()).toMatchObject({ mistakes: 1, state: { hintsUsed: 0 } });
    });
  });

  it('keeps the hints used across a refresh and records them when the game ends', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(7, 'hard')));
    const games = createMemoryGameStore();
    const records = createMemoryRecordStore();
    renderApp('/play?difficulty=hard', games, records);
    await screen.findByText('Puzzle #7');
    fireEvent.click(cell(1, 3));
    fireEvent.click(screen.getByRole('button', { name: /^Hint,/ }));
    expect(screen.getByRole('button', { name: 'Hint, 2 remaining' })).toBeInTheDocument();
    expect(cell(1, 3)).toHaveAccessibleName(/, hint$/);

    cleanup(); // a refresh
    renderApp('/play?difficulty=hard', games, records);
    await screen.findByText('Puzzle #7');
    expect(screen.getByRole('button', { name: 'Hint, 2 remaining' })).toBeInTheDocument();
    expect(cell(1, 3)).toHaveAccessibleName(/, hint$/);

    solveWholeBoard();
    await waitFor(async () => {
      expect(await records.list()).toHaveLength(1);
    });
    expect((await records.list())[0]).toMatchObject({
      status: 'completed',
      hintsUsed: 1,
      hintFree: false,
    });
  });

  it('records the hints used on an abandoned game', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(2, 'easy', 'other')));
    const saved = savedGame();
    const hinted = {
      ...saved,
      state: { ...saved.state, hintsUsed: 2 },
    };
    const records = createMemoryRecordStore();
    renderApp('/', createMemoryGameStore(hinted), records);
    fireEvent.click(screen.getByRole('button', { name: /^Easy/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Start new game' }));
    await screen.findByText('Puzzle #2');
    expect((await records.list())[0]).toMatchObject({
      status: 'abandoned',
      hintsUsed: 2,
      hintFree: false,
    });
  });
});

function record(patch: Partial<GameRecord> = {}): GameRecord {
  return {
    id: `r${Math.random()}`,
    puzzleId: 'p',
    difficulty: 'hard',
    number: 3,
    status: 'completed',
    elapsedMs: 600_000,
    mistakes: 0,
    hintsUsed: 0,
    hintFree: true,
    endedAt: Date.now(),
    ...patch,
  };
}

describe('completion screen', () => {
  async function finishGame(records = createMemoryRecordStore(), withHint = false) {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(7, 'hard')));
    renderApp('/play?difficulty=hard', createMemoryGameStore(), records);
    await screen.findByText('Puzzle #7');
    if (withHint) {
      fireEvent.click(cell(1, 3));
      fireEvent.click(screen.getByRole('button', { name: /^Hint,/ }));
    }
    solveWholeBoard();
    return screen.findByRole('heading', { name: 'Solved!' });
  }

  it('shows the result with a first-win and hint-free badge', async () => {
    await finishGame();
    expect(screen.getByText('Hard #7')).toBeInTheDocument();
    expect(screen.getByText('Hint-free')).toBeInTheDocument();
    expect(screen.getByText('First Hard win')).toBeInTheDocument();
    expect(screen.getByText('Mistakes').nextSibling).toHaveTextContent('None');
    expect(screen.getByRole('button', { name: 'New game' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Home' })).toBeInTheDocument();
  });

  it('shows the hints used and no hint-free badge when a hint was taken', async () => {
    await finishGame(createMemoryRecordStore(), true);
    expect(screen.queryByText('Hint-free')).not.toBeInTheDocument();
    expect(screen.getByText('1 hint used')).toBeInTheDocument();
  });

  it('flags a new best time and a new hint-free best', async () => {
    const records = createMemoryRecordStore([
      record({ elapsedMs: 3_600_000 }),
      record({ elapsedMs: 3_000_000, hintsUsed: 2, hintFree: false }),
    ]);
    await finishGame(records);
    expect(screen.getByText('New best time')).toBeInTheDocument();
    expect(screen.getByText('New hint-free best')).toBeInTheDocument();
    expect(screen.queryByText('First Hard win')).not.toBeInTheDocument();
  });

  it('does not flag a best time that was not beaten', async () => {
    await finishGame(createMemoryRecordStore([record({ elapsedMs: 0 })]));
    expect(screen.queryByText('New best time')).not.toBeInTheDocument();
  });

  it('goes home and to the stats page', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    await finishGame();
    fireEvent.click(screen.getByRole('button', { name: 'View stats' }));
    expect(await screen.findByRole('heading', { name: 'Stats' })).toBeInTheDocument();
  });
});

describe('stats page', () => {
  it('shows an empty state for a new player', async () => {
    renderApp('/stats');
    expect(await screen.findByText('No games yet.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('summarises the records, counting abandoned games as played but not won', async () => {
    const records = createMemoryRecordStore([
      record({ elapsedMs: 125_000 }),
      record({ elapsedMs: 95_000, hintsUsed: 1, hintFree: false }),
      record({ status: 'abandoned', elapsedMs: 5000 }),
      record({ status: 'failed', difficulty: 'easy' }),
    ]);
    renderApp('/stats', createMemoryGameStore(), records);
    await screen.findByRole('heading', { name: 'Summary' });
    const value = (label: string) => screen.getByText(label).nextSibling?.textContent;
    expect(value('Played')).toBe('4');
    expect(value('Won')).toBe('2');
    expect(value('Win rate')).toBe('50%');
    expect(value('Streak')).toBe('1');

    const hard = screen.getByRole('row', { name: /Hard/ });
    expect(hard).toHaveTextContent('2:05'); // best hint-free
    expect(hard).toHaveTextContent('1:35'); // best overall
    expect(screen.getByRole('row', { name: /Easy/ })).not.toHaveTextContent(/\d:\d\d/);
  });

  it('lists recent games with their hints and keeps long histories in a scrolling list', async () => {
    const many = Array.from({ length: 60 }, (_, i) =>
      record({
        number: i + 1,
        endedAt: Date.now() - i * 1000,
        hintsUsed: i === 0 ? 2 : 0,
        hintFree: i !== 0,
      }),
    );
    renderApp('/stats', createMemoryGameStore(), createMemoryRecordStore(many));
    const list = await screen.findByRole('list', { name: 'Recent games' });
    expect(list.children).toHaveLength(60);
    expect(list.children[0]).toHaveTextContent('Hard #1');
    expect(list.children[0]).toHaveTextContent('Won, 2 hints');
    expect(list.children[1]).toHaveTextContent('Won, hint-free');
  });

  it('is reachable from the home screen', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Stats' }));
    expect(await screen.findByRole('heading', { name: 'Stats' })).toBeInTheDocument();
  });
});

describe('settings screen routes', () => {
  it('opens from the home screen and goes back', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Change' }));
    expect(await screen.findByRole('heading', { name: 'Appearance' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByRole('button', { name: /^Easy/ })).toBeInTheDocument();
  });

  it('opens from the in-game panel and keeps the game', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(puzzleResponse(7, 'hard')));
    const games = createMemoryGameStore();
    renderApp('/play?difficulty=hard', games);
    await screen.findByText('Puzzle #7');
    fireEvent.click(cell(1, 3));
    fireEvent.click(screen.getByRole('button', { name: /^4,/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Theme and display settings' }));
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect((await games.load())?.state.cells[2]?.value).toBe(4);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByText('Puzzle #7')).toBeInTheDocument();
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, 4');
  });
});
