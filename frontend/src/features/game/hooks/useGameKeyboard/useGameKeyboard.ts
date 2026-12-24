import type { SessionAction } from '@sudoku/shared';
import { useEffect } from 'react';
import { actionForKey, actionForShortcut } from '../../logic/keys/keys';

/** Turns key presses into game actions while `enabled` (not loading, paused or over). */
export function useGameKeyboard(enabled: boolean, dispatch: (action: SessionAction) => void) {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const action =
        event.ctrlKey || event.metaKey || event.altKey
          ? actionForShortcut(event)
          : actionForKey(event.key);
      if (!action) return;
      event.preventDefault();
      dispatch(action);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [enabled, dispatch]);
}
