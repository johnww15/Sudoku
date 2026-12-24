import type { GameState } from '@sudoku/shared';
import { useEffect } from 'react';
import { useLatest } from '../../../../hooks/useLatest/useLatest';
import type { GameProgress } from '../../../../types/game';

export interface GameEventHandlers {
  /** After every change, once on mount, and as the clock ticks over to a new second. */
  onStateChange?: (state: GameState, progress: GameProgress & { failed: boolean }) => void;
  /** Once, when the board becomes solved. */
  onSolved?: (progress: GameProgress) => void;
  /** Once, when the third mistake ends the game. */
  onFailed?: (progress: GameProgress) => void;
}

interface GameEventsInput extends GameEventHandlers {
  state: GameState;
  progress: GameProgress;
  solved: boolean;
  failed: boolean;
}

/**
 * Tells the parent what is happening in the game. The handlers are read through a ref, so a parent
 * that passes new functions on every render does not make these fire again.
 */
export function useGameEvents({
  state,
  progress,
  solved,
  failed,
  onStateChange,
  onSolved,
  onFailed,
}: GameEventsInput) {
  // Declared before the effects below, so it is already up to date when they run.
  const latest = useLatest({ progress, onStateChange, onSolved, onFailed });
  const { elapsedMs, mistakes } = progress;

  useEffect(() => {
    latest.current.onStateChange?.(state, { ...latest.current.progress, failed });
  }, [latest, state, elapsedMs, mistakes, failed]);

  useEffect(() => {
    if (solved) latest.current.onSolved?.(latest.current.progress);
  }, [latest, solved]);

  useEffect(() => {
    if (failed) latest.current.onFailed?.(latest.current.progress);
  }, [latest, failed]);
}
