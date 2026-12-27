/** Finding and filling cells in tests that render a game of the sample puzzle. */
import { SAMPLE_PUZZLE } from '@sudoku/shared';
import { fireEvent, screen } from '@testing-library/react';

export function cell(row: number, col: number): HTMLElement {
  return screen.getByRole('button', { name: new RegExp(`^Row ${row}, column ${col},`) });
}

export function pad(digit: number | string): HTMLElement {
  return screen.getByRole('button', { name: new RegExp(`^${digit},`) });
}

export function flagged(attribute: 'same' | 'peer' | 'conflict' | 'selected'): number {
  return document.querySelectorAll(`[data-${attribute}="true"]`).length;
}

export function openSettings() {
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
}

export function solveWholeBoard() {
  for (let i = 0; i < 81; i++) {
    if (SAMPLE_PUZZLE.puzzle[i] !== '0') continue;
    fireEvent.click(cell(Math.floor(i / 9) + 1, (i % 9) + 1));
    fireEvent.click(pad(SAMPLE_PUZZLE.solution[i] ?? ''));
  }
}
