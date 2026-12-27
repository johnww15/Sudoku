import { SAMPLE_PUZZLE } from '@sudoku/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMemoryRecordStore, playedPuzzles } from '../features/persistence/records/records';
import { createMemoryGameStore } from '../features/persistence/saved/saved';
import {
  cell,
  fetchMock,
  PUZZLE_ID,
  puzzleRequests,
  puzzleResponse,
  record,
  renderApp,
  setUpAppTest,
  solveWholeBoard,
} from '../test/appHarness';

setUpAppTest();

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
