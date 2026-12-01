import { SAMPLE_PUZZLE } from '@sudoku/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Game } from './Game';

function cell(row: number, col: number): HTMLElement {
  return screen.getByRole('button', { name: new RegExp(`^Row ${row}, column ${col},`) });
}

function pad(label: string): HTMLElement {
  return screen.getByRole('button', { name: label });
}

describe('Game', () => {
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
    fireEvent.click(pad('4'));
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, 4');
    fireEvent.click(pad('Erase'));
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, empty');
  });

  it('does not let a given cell be changed or erased', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    fireEvent.click(cell(1, 1));
    fireEvent.click(pad('9'));
    expect(cell(1, 1)).toHaveAccessibleName('Row 1, column 1, 5, given');
    fireEvent.click(pad('Erase'));
    expect(cell(1, 1)).toHaveAccessibleName('Row 1, column 1, 5, given');
  });

  it('supports keyboard entry, erase and arrow navigation', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    fireEvent.click(cell(1, 3));
    fireEvent.keyDown(window, { key: '7' });
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, 7');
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
    for (let i = 0; i < 81; i++) {
      if (SAMPLE_PUZZLE.puzzle[i] !== '0') continue;
      fireEvent.click(cell(Math.floor(i / 9) + 1, (i % 9) + 1));
      fireEvent.click(pad(SAMPLE_PUZZLE.solution[i] ?? ''));
    }
    expect(screen.getByRole('status')).toHaveTextContent('Solved!');
    expect(screen.queryByRole('button', { name: 'Erase' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(cell(1, 3)).toHaveAccessibleName('Row 1, column 3, empty');
  });

  it('does not take input once solved', () => {
    render(<Game puzzle={SAMPLE_PUZZLE.puzzle} />);
    for (let i = 0; i < 81; i++) {
      if (SAMPLE_PUZZLE.puzzle[i] !== '0') continue;
      fireEvent.click(cell(Math.floor(i / 9) + 1, (i % 9) + 1));
      fireEvent.click(pad(SAMPLE_PUZZLE.solution[i] ?? ''));
    }
    fireEvent.keyDown(window, { key: 'Backspace' });
    expect(screen.getByRole('status')).toHaveTextContent('Solved!');
  });
});
