import type { GameAction } from '@sudoku/shared';

export function actionForKey(key: string): GameAction | null {
  if (/^[1-9]$/.test(key)) return { type: 'enter', digit: Number(key) };
  switch (key) {
    case '0':
    case 'Backspace':
    case 'Delete':
      return { type: 'erase' };
    case 'ArrowUp':
      return { type: 'move', dRow: -1, dCol: 0 };
    case 'ArrowDown':
      return { type: 'move', dRow: 1, dCol: 0 };
    case 'ArrowLeft':
      return { type: 'move', dRow: 0, dCol: -1 };
    case 'ArrowRight':
      return { type: 'move', dRow: 0, dCol: 1 };
    case 'n':
    case 'N':
      return { type: 'toggleNotesMode' };
    case 'Escape':
      return { type: 'select', index: null };
    default:
      return null;
  }
}

/** Undo/redo shortcuts, which need a modifier: Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y. */
export function actionForShortcut(event: {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}): GameAction | null {
  if (event.altKey || !(event.ctrlKey || event.metaKey)) return null;
  const key = event.key.toLowerCase();
  if (key === 'z') return { type: event.shiftKey ? 'redo' : 'undo' };
  if (key === 'y') return { type: 'redo' };
  return null;
}
