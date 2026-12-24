import { createGame, gameReducer, SAMPLE_PUZZLE } from '@sudoku/shared';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryGameStore, SAVED_GAME_VERSION } from '../saved/saved';
import type { GameStore, SavedGame } from '../saved/saved';
import { CLOCK_SAVE_INTERVAL_MS, SAVE_DELAY_MS, useSaveGame } from './useSaveGame';

const meta = {
  schemaVersion: SAVED_GAME_VERSION,
  difficulty: 'hard',
  id: 'p',
  number: 1,
  seed: null,
  puzzle: SAMPLE_PUZZLE.puzzle,
  solution: SAMPLE_PUZZLE.solution,
} as const;

const start = createGame(SAMPLE_PUZZLE.puzzle);
const moved = gameReducer(start, { type: 'select', index: 2 });

function countingStore() {
  const inner = createMemoryGameStore();
  const saves: SavedGame[] = [];
  const store: GameStore = {
    load: () => inner.load(),
    save: (game) => {
      saves.push(game);
      return inner.save(game);
    },
    clear: () => inner.clear(),
  };
  return { store, saves, inner };
}

const progress = (elapsedMs: number, mistakes = 0) => ({
  elapsedMs,
  mistakes,
  hintsUsed: 0,
  failed: false,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('useSaveGame', () => {
  it('saves shortly after a change, and only once for a burst of changes', () => {
    const { store, saves } = countingStore();
    const { result } = renderHook(() => useSaveGame(store, meta));
    act(() => {
      result.current(start, progress(0));
      result.current(moved, progress(0));
    });
    expect(saves).toHaveLength(0);
    act(() => {
      vi.advanceTimersByTime(SAVE_DELAY_MS);
    });
    expect(saves).toHaveLength(1);
    expect(saves[0]?.state).toBe(moved);
  });

  it('does not rewrite the game every second while only the clock moves', () => {
    const { store, saves } = countingStore();
    const { result } = renderHook(() => useSaveGame(store, meta));
    act(() => {
      result.current(moved, progress(0));
      vi.advanceTimersByTime(SAVE_DELAY_MS);
    });
    expect(saves).toHaveLength(1);

    for (let second = 1; second <= 12; second++) {
      act(() => {
        vi.advanceTimersByTime(1000);
        result.current(moved, progress(second * 1000));
      });
    }
    // 12 seconds of ticking: a write about every five seconds, not twelve.
    expect(saves.length).toBeGreaterThan(1);
    expect(saves.length).toBeLessThanOrEqual(1 + Math.ceil(12_000 / CLOCK_SAVE_INTERVAL_MS));
    expect(saves.at(-1)?.elapsedMs).toBeGreaterThanOrEqual(10_000);
  });

  it('writes the latest time straight away when the page is hidden', () => {
    const { store, saves } = countingStore();
    const { result } = renderHook(() => useSaveGame(store, meta));
    act(() => {
      result.current(moved, progress(0));
      vi.advanceTimersByTime(SAVE_DELAY_MS);
      vi.advanceTimersByTime(1000);
      result.current(moved, progress(1000));
    });
    expect(saves).toHaveLength(1);
    act(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(saves).toHaveLength(2);
    expect(saves[1]?.elapsedMs).toBe(1000);
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  });

  it('writes nothing twice when nothing changed', () => {
    const { store, saves } = countingStore();
    const { result, unmount } = renderHook(() => useSaveGame(store, meta));
    act(() => {
      result.current(moved, progress(0));
      vi.advanceTimersByTime(SAVE_DELAY_MS);
    });
    unmount();
    expect(saves).toHaveLength(1);
  });

  it('writes pending changes when the screen is left', () => {
    const { store, saves } = countingStore();
    const { result, unmount } = renderHook(() => useSaveGame(store, meta));
    act(() => {
      result.current(moved, progress(0));
    });
    unmount();
    expect(saves).toHaveLength(1);
  });

  it('reports a write that fails instead of leaving the rejection unhandled', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const failing: GameStore = {
      load: () => Promise.resolve(null),
      save: () => Promise.reject(new Error('quota exceeded')),
      clear: () => Promise.resolve(),
    };
    const { result } = renderHook(() => useSaveGame(failing, meta));
    act(() => {
      result.current(moved, progress(0));
      vi.advanceTimersByTime(SAVE_DELAY_MS);
    });
    await Promise.resolve();
    expect(logged).toHaveBeenCalledWith('Could not save the game:', expect.any(Error));
    logged.mockRestore();
  });

  it('clears the saved game once it is won or failed, and writes nothing after', async () => {
    const { store, saves, inner } = countingStore();
    const { result, unmount } = renderHook(() => useSaveGame(store, meta));
    act(() => {
      result.current(moved, progress(0));
      vi.advanceTimersByTime(SAVE_DELAY_MS);
    });
    expect(await inner.load()).not.toBeNull();
    act(() => {
      result.current(moved, { ...progress(5000), failed: true });
    });
    unmount();
    await Promise.resolve();
    expect(await inner.load()).toBeNull();
    expect(saves).toHaveLength(1);
  });
});
