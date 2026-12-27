import { SAMPLE_PUZZLE } from '@sudoku/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { cell, flagged, openSettings, pad, solveWholeBoard } from '../../../test/gameBoard';
import { Game } from './Game';

beforeEach(() => {
  window.localStorage.clear();
});

describe('Game basics', () => {
  it('renders all 81 cells with the puzzle givens locked in', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    expect(screen.getAllByRole('button', { name: /^Row \d, column \d,/ })).toHaveLength(81);
    expect(cell(1, 1)).toHaveAccessibleName('Row 1, column 1, 5, given');
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, empty');
  });

  it('places a digit with the number pad and erases it', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    fireEvent.click(cell(1, 3));
    expect(cell(1, 3)).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(pad(4));
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, 4');
    fireEvent.click(screen.getByRole('button', { name: 'Erase' }));
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, empty');
  });

  it('does not let a given cell be changed or erased', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    fireEvent.click(cell(1, 1));
    fireEvent.click(pad(9));
    expect(cell(1, 1)).toHaveAccessibleName('Row 1, column 1, 5, given');
    fireEvent.click(screen.getByRole('button', { name: 'Erase' }));
    expect(cell(1, 1)).toHaveAccessibleName('Row 1, column 1, 5, given');
  });

  it('supports keyboard entry, erase and arrow navigation', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    fireEvent.click(cell(1, 3));
    fireEvent.keyDown(window, { key: '2' });
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, 2');
    fireEvent.keyDown(window, { key: 'Backspace' });
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, empty');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(cell(1, 4)).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(window, { key: 'ArrowDown' });
    expect(cell(2, 4)).toHaveAttribute('aria-pressed', 'true');
  });

  it('keeps a single tab stop on the board', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    const stops = screen
      .getAllByRole('button', { name: /^Row \d, column \d,/ })
      .filter((el) => el.tabIndex === 0);
    expect(stops).toHaveLength(1);
  });

  it('shows a solved state when the puzzle is completed, then resets', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    solveWholeBoard();
    expect(screen.getByRole('status')).toHaveTextContent('Solved!');
    expect(screen.queryByRole('button', { name: 'Erase' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, empty');
  });

  it('does not take input once solved', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    solveWholeBoard();
    fireEvent.keyDown(window, { key: 'Backspace' });
    expect(screen.getByRole('status')).toHaveTextContent('Solved!');
  });
});

describe('same-number and peer highlighting', () => {
  it('highlights every other cell with the same digit when a filled cell is selected', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    fireEvent.click(cell(1, 1));
    expect(cell(1, 1)).toHaveAttribute('data-selected', 'true');
    expect(cell(1, 1)).toHaveAttribute('data-same', 'false');
    expect(cell(2, 6)).toHaveAttribute('data-same', 'true');
    expect(cell(8, 9)).toHaveAttribute('data-same', 'true');
    expect(flagged('same')).toBe(2);
    expect(cell(5, 5)).toHaveAttribute('data-same', 'false');
  });

  it('highlights the row, column and box of the selected cell', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    fireEvent.click(cell(1, 1));
    expect(cell(1, 9)).toHaveAttribute('data-peer', 'true');
    expect(cell(9, 1)).toHaveAttribute('data-peer', 'true');
    expect(cell(3, 3)).toHaveAttribute('data-peer', 'true');
    expect(cell(5, 5)).toHaveAttribute('data-peer', 'false');
    expect(flagged('peer')).toBe(20);
  });

  it('shows peers only when an empty cell is selected', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    fireEvent.click(cell(1, 3));
    expect(flagged('same')).toBe(0);
    expect(flagged('peer')).toBe(20);
  });

  it('follows the digit as the selection and the board change', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    fireEvent.click(cell(1, 3));
    fireEvent.click(pad(4));
    expect(flagged('same')).toBe(1 + [...SAMPLE_PUZZLE.puzzle].filter((c) => c === '4').length - 1);
    fireEvent.click(cell(5, 1));
    expect(flagged('same')).toBe(1 + [...SAMPLE_PUZZLE.puzzle].filter((c) => c === '4').length - 1);
    expect(cell(1, 3)).toHaveAttribute('data-same', 'true');
  });

  it('can turn the row, column and box highlight off', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    openSettings();
    fireEvent.click(screen.getByRole('checkbox', { name: /row, column and box/i }));
    fireEvent.click(cell(1, 1));
    expect(flagged('peer')).toBe(0);
    expect(flagged('same')).toBe(2);
  });
});

describe('conflicts', () => {
  it('flags a duplicate the player enters, but not the given it clashes with', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    fireEvent.click(cell(1, 3));
    fireEvent.click(pad(5));
    expect(cell(1, 3)).toHaveAttribute('data-conflict', 'true');
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, 5, conflict');
    expect(cell(1, 1)).toHaveAttribute('data-conflict', 'false');
  });

  it('clears the flag when the digit is erased or changed', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    fireEvent.click(cell(1, 3));
    fireEvent.click(pad(5));
    expect(flagged('conflict')).toBe(1);
    fireEvent.click(pad(4));
    expect(flagged('conflict')).toBe(0);
    fireEvent.click(pad(5));
    fireEvent.click(screen.getByRole('button', { name: 'Erase' }));
    expect(flagged('conflict')).toBe(0);
  });

  it('can turn conflict marking off', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    openSettings();
    fireEvent.click(screen.getByRole('checkbox', { name: /mark conflicts/i }));
    fireEvent.click(cell(1, 3));
    fireEvent.click(pad(5));
    expect(flagged('conflict')).toBe(0);
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, 5');
  });
});

describe('number pad counts', () => {
  const fivesGiven = [...SAMPLE_PUZZLE.puzzle].filter((c) => c === '5').length;

  it('shows how many of each digit remain and updates as digits are placed', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    expect(pad(5)).toHaveAccessibleName(`5, ${9 - fivesGiven} remaining`);
    fireEvent.click(cell(1, 3));
    fireEvent.click(pad(5));
    expect(pad(5)).toHaveAccessibleName(`5, ${9 - fivesGiven - 1} remaining`);
    fireEvent.click(screen.getByRole('button', { name: 'Erase' }));
    expect(pad(5)).toHaveAccessibleName(`5, ${9 - fivesGiven} remaining`);
  });
});

describe('tapping the selected cell again', () => {
  it('clears the selection and every highlight', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    fireEvent.click(cell(1, 1));
    expect(flagged('selected')).toBe(1);
    expect(flagged('peer')).toBeGreaterThan(0);
    expect(flagged('same')).toBeGreaterThan(0);
    fireEvent.click(cell(1, 1));
    expect(flagged('selected')).toBe(0);
    expect(flagged('peer')).toBe(0);
    expect(flagged('same')).toBe(0);
  });

  it('selects again on the next tap', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    fireEvent.click(cell(1, 1));
    fireEvent.click(cell(1, 1));
    fireEvent.click(cell(1, 1));
    expect(flagged('selected')).toBe(1);
  });

  it('still places the picked digit in digit-first mode', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    openSettings();
    fireEvent.click(screen.getByRole('checkbox', { name: /digit-first/i }));
    fireEvent.click(pad(4));
    fireEvent.click(cell(1, 3));
    fireEvent.click(cell(1, 3));
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, 4');
    expect(flagged('selected')).toBe(1);
  });
});
