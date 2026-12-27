import { useEffect } from 'react';
import type { RefObject } from 'react';

/**
 * Keeps keyboard focus on the selected cell while the board holds it, so the focus ring and a screen
 * reader follow the arrow keys. Focus elsewhere on the screen is left where it is.
 */
export function useFocusFollowsSelection(
  board: RefObject<HTMLElement | null>,
  selected: number | null,
) {
  useEffect(() => {
    if (selected === null || !board.current?.contains(document.activeElement)) return;
    board.current.querySelectorAll('button')[selected]?.focus();
  }, [board, selected]);
}
