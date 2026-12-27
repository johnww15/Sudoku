import { getHighlights } from '@sudoku/shared';
import type { GameState, Highlights } from '@sudoku/shared';
import { useMemo } from 'react';

const NO_CELLS: ReadonlySet<number> = new Set();

interface HighlightOptions {
  peerHighlight: boolean;
  conflictHighlight: boolean;
}

/** The cells to mark on the board, leaving out the kinds the player has switched off. */
export function useHighlights(
  state: GameState,
  activeDigit: number | null,
  { peerHighlight, conflictHighlight }: HighlightOptions,
): Highlights {
  return useMemo(() => {
    const all = getHighlights(state.cells, state.selected, activeDigit);
    return {
      sameDigit: all.sameDigit,
      peers: peerHighlight ? all.peers : NO_CELLS,
      conflicts: conflictHighlight ? all.conflicts : NO_CELLS,
    };
  }, [state.cells, state.selected, activeDigit, peerHighlight, conflictHighlight]);
}
