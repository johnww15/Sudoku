import { SAMPLE_PUZZLE } from '@sudoku/shared';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMemoryRecordStore } from '../features/persistence/records/records';
import { createMemoryGameStore } from '../features/persistence/saved/saved';
import {
  cell,
  fetchMock,
  PUZZLE_ID,
  puzzleResponse,
  record,
  renderApp,
  savedGame,
  setUpAppTest,
  solveWholeBoard,
} from '../test/appHarness';

setUpAppTest();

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
