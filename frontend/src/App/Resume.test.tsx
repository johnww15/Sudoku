import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMemoryGameStore } from '../features/persistence/saved/saved';
import {
  cell,
  fetchMock,
  puzzleRequests,
  puzzleResponse,
  renderApp,
  savedGame,
  setUpAppTest,
  solveWholeBoard,
} from '../test/appHarness';

setUpAppTest();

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
