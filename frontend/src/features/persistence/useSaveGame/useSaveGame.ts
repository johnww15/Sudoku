import type { GameState } from '@sudoku/shared';
import { useCallback, useEffect, useRef } from 'react';
import { reportFailure } from '../../../logic/reportFailure/reportFailure';
import type { GameProgress } from '../../../types/game';
import type { GameStore, SavedGame } from '../saved/saved';

/** How long to wait after the last change before writing the game to storage. */
export const SAVE_DELAY_MS = 400;

/** While nothing but the clock changes, write the elapsed time no more often than this. */
export const CLOCK_SAVE_INTERVAL_MS = 5000;

type Meta = Omit<SavedGame, 'state' | 'elapsedMs' | 'mistakes'>;

/**
 * Saves the game shortly after each change, and straight away when the page is hidden or left.
 * The clock ticks every second but is only written every few seconds (and on hide), so an idle
 * player does not rewrite the whole game, undo history included, once a second.
 */
export function useSaveGame(store: GameStore, meta: Meta) {
  const latest = useRef<SavedGame | null>(null);
  const written = useRef<SavedGame | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastWrite = useRef(0);
  const metaRef = useRef(meta);
  useEffect(() => {
    metaRef.current = meta;
  });

  const flush = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    const game = latest.current;
    const done = written.current;
    if (!game) return;
    const unchanged =
      done?.state === game.state &&
      done.mistakes === game.mistakes &&
      done.elapsedMs === game.elapsedMs;
    if (unchanged) return;
    written.current = game;
    lastWrite.current = Date.now();
    store.save(game).catch(reportFailure('save the game'));
  }, [store]);

  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHidden);
      flush();
    };
  }, [flush]);

  return useCallback(
    (state: GameState, progress: GameProgress & { failed: boolean }) => {
      if (state.status === 'solved' || progress.failed) {
        // A finished game is not offered for resume.
        if (timer.current !== null) clearTimeout(timer.current);
        timer.current = null;
        latest.current = null;
        written.current = null;
        store.clear().catch(reportFailure('clear the finished game'));
        return;
      }
      const previous = latest.current;
      latest.current = {
        ...metaRef.current,
        state,
        elapsedMs: progress.elapsedMs,
        mistakes: progress.mistakes,
      };
      const changed =
        !previous || previous.state !== state || previous.mistakes !== progress.mistakes;
      if (changed) {
        if (timer.current !== null) clearTimeout(timer.current);
        timer.current = setTimeout(flush, SAVE_DELAY_MS);
      } else if (
        timer.current === null &&
        Date.now() - lastWrite.current >= CLOCK_SAVE_INTERVAL_MS
      ) {
        flush();
      }
    },
    [store, flush],
  );
}
