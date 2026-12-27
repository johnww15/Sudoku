import { SAMPLE_PUZZLE } from '@sudoku/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { cell, flagged, openSettings, pad } from '../../../test/gameBoard';
import { Game } from './Game';

beforeEach(() => {
  window.localStorage.clear();
});

describe('digit-first input', () => {
  const twos = [...SAMPLE_PUZZLE.puzzle].filter((c) => c === '2').length;

  function enableDigitFirst() {
    openSettings();
    fireEvent.click(screen.getByRole('checkbox', { name: /digit-first/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  }

  it('highlights every copy of the picked digit and places it on the next cell tap', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    enableDigitFirst();
    fireEvent.click(pad(2));
    expect(pad(2)).toHaveAttribute('aria-pressed', 'true');
    expect(flagged('same')).toBe(twos);

    fireEvent.click(cell(1, 3));
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, 2');
    expect(pad(2)).toHaveAttribute('aria-pressed', 'true');
    expect(flagged('same')).toBe(twos);
  });

  it('keeps the picked digit for repeated placement and deselects on a second tap', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    enableDigitFirst();
    fireEvent.click(pad(2));
    fireEvent.click(cell(1, 3));
    fireEvent.click(cell(5, 8));
    expect(cell(5, 8)).toHaveAccessibleName('Row 5, column 8, 2');
    fireEvent.click(pad(2));
    expect(pad(2)).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(cell(2, 3));
    expect(cell(2, 3)).toHaveAccessibleName('Row 2, column 3, empty');
  });

  it('does not overwrite a given when tapped with a digit picked', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    enableDigitFirst();
    fireEvent.click(pad(2));
    fireEvent.click(cell(1, 1));
    expect(cell(1, 1)).toHaveAccessibleName('Row 1, column 1, 5, given');
  });

  it('places digits straight away when digit-first is off', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    expect(pad(2)).not.toHaveAttribute('aria-pressed');
    fireEvent.click(cell(1, 3));
    fireEvent.click(pad(2));
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, 2');
  });
});

describe('settings', () => {
  it('remembers the choices after a reload', () => {
    const first = render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    openSettings();
    fireEvent.click(screen.getByRole('checkbox', { name: /digit-first/i }));
    fireEvent.click(screen.getByRole('checkbox', { name: /mark conflicts/i }));
    first.unmount();

    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    openSettings();
    expect(screen.getByRole('checkbox', { name: /digit-first/i })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /mark conflicts/i })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: /row, column and box/i })).toBeChecked();
  });

  it('opens and closes the panel, including with Escape', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    const button = screen.getByRole('button', { name: 'Settings' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(screen.getByRole('checkbox', { name: /mark conflicts/i }), {
      key: 'Escape',
    });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group', { name: 'Settings' })).not.toBeInTheDocument();
  });
});

describe('notes and undo', () => {
  // Row 1, column 3 is empty in the sample puzzle.
  it('toggles notes mode with the button and the N key', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    const toggle = screen.getByRole('switch', { name: 'Notes' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Notes on')).toHaveAttribute('data-visible', 'false');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('Notes on')).toHaveAttribute('data-visible', 'true');
    fireEvent.keyDown(window, { key: 'n' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
  });

  it('pencils a note instead of a digit in notes mode, and shows it in the cell label', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    fireEvent.click(cell(1, 3));
    fireEvent.click(screen.getByRole('switch', { name: 'Notes' }));
    fireEvent.click(pad(4));
    fireEvent.click(pad(6));
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, empty, notes 4 6');
    fireEvent.click(pad(4));
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, empty, notes 6');
  });

  it('clears matching peer notes when a digit is placed, unless the setting is off', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    fireEvent.click(cell(1, 4));
    fireEvent.keyDown(window, { key: 'n' });
    fireEvent.click(pad(4));
    fireEvent.keyDown(window, { key: 'n' });
    fireEvent.click(cell(1, 3));
    fireEvent.click(pad(4));
    expect(cell(1, 4)).toHaveAccessibleName('Row 1, column 4, empty');
  });

  it('keeps peer notes when the setting is off', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    openSettings();
    fireEvent.click(screen.getByRole('checkbox', { name: /clear matching notes/i }));
    fireEvent.click(cell(1, 4));
    fireEvent.keyDown(window, { key: 'n' });
    fireEvent.click(pad(4));
    fireEvent.keyDown(window, { key: 'n' });
    fireEvent.click(cell(1, 3));
    fireEvent.click(pad(4));
    expect(cell(1, 4)).toHaveAccessibleName('Row 1, column 4, empty, notes 4');
  });

  it('disables undo and redo until there is something to undo or redo', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    const undo = screen.getByRole('button', { name: 'Undo' });
    const redo = screen.getByRole('button', { name: 'Redo' });
    expect(undo).toBeDisabled();
    expect(redo).toBeDisabled();
    fireEvent.click(cell(1, 3));
    fireEvent.click(pad(4));
    expect(undo).toBeEnabled();
    fireEvent.click(undo);
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, empty');
    expect(undo).toBeDisabled();
    expect(redo).toBeEnabled();
    fireEvent.click(redo);
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, 4');
  });

  it('undoes and redoes with keyboard shortcuts', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    fireEvent.click(cell(1, 3));
    fireEvent.click(pad(4));
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, empty');
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true });
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, 4');
    fireEvent.keyDown(window, { key: 'y', ctrlKey: true });
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, 4');
  });
});
