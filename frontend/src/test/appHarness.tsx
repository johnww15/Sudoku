/** What the tests that render the whole app share. */
import { createGame, gameReducer, SAMPLE_PUZZLE } from '@sudoku/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, vi } from 'vitest';
import { AppRoutes } from '../App/App';
import {
  createMemoryRecordStore,
  RecordStoreContext,
} from '../features/persistence/records/records';
import type { GameRecord, RecordStore } from '../features/persistence/records/records';
import {
  createMemoryGameStore,
  GameStoreContext,
  SAVED_GAME_VERSION,
} from '../features/persistence/saved/saved';
import type { GameStore, SavedGame } from '../features/persistence/saved/saved';

export const PUZZLE_ID = '11111111-1111-4111-8111-111111111111';

export const fetchMock = vi.fn<(input: string) => Promise<Response>>();

/** Call once in a test file: a fresh device and a fresh fake API for each test. */
export function setUpAppTest(): void {
  beforeEach(() => {
    window.localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });
}

export function puzzleResponse(number = 7, difficulty = 'hard', id = PUZZLE_ID): Response {
  return Response.json({
    puzzles: [
      { id, difficulty, number, givens: SAMPLE_PUZZLE.puzzle, solution: SAMPLE_PUZZLE.solution },
    ],
  });
}

export function renderApp(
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

export function puzzleRequests(): string[] {
  return fetchMock.mock.calls.map(([url]) => url).filter((url) => url.includes('/puzzles'));
}

export function cell(row: number, col: number): HTMLElement {
  return screen.getByRole('button', { name: new RegExp(`^Row ${row}, column ${col},`) });
}

export function solveWholeBoard(): void {
  for (let i = 0; i < 81; i++) {
    if (SAMPLE_PUZZLE.puzzle[i] !== '0') continue;
    fireEvent.click(cell(Math.floor(i / 9) + 1, (i % 9) + 1));
    fireEvent.click(
      screen.getByRole('button', { name: new RegExp(`^${SAMPLE_PUZZLE.solution[i]},`) }),
    );
  }
}

export function savedGame(overrides: Partial<SavedGame> = {}): SavedGame {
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

export function record(patch: Partial<GameRecord> = {}): GameRecord {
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
