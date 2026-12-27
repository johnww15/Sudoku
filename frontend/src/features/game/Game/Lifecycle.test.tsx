import { createGame, SAMPLE_PUZZLE } from '@sudoku/shared';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SETTINGS_STORAGE_KEY } from '../../settings/settings/settings';
import { Game } from './Game';

const { puzzle, solution } = SAMPLE_PUZZLE;
const empty = puzzle.indexOf('0');
const row = Math.floor(empty / 9) + 1;
const col = (empty % 9) + 1;
const right = solution[empty] ?? '1';
const wrong = right === '9' ? '1' : String(Number(right) + 1);

function cell(): HTMLElement {
  return screen.getByRole('button', { name: new RegExp(`^Row ${row}, column ${col},`) });
}

function pad(digit: string): HTMLElement {
  return screen.getByRole('button', { name: new RegExp(`^${digit},`) });
}

function setSettings(patch: Record<string, boolean>) {
  window.localStorage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({ version: 1, settings: patch }),
  );
}

function place(digit: string) {
  // Tapping the selected cell again would deselect it.
  if (cell().getAttribute('aria-pressed') !== 'true') fireEvent.click(cell());
  fireEvent.click(pad(digit));
}

function elapse(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(0);
});
afterEach(() => {
  vi.useRealTimers();
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
});

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

describe('timer', () => {
  it('waits for the first interaction', () => {
    render(<Game puzzle={puzzle} solution={solution} />);
    elapse(5000);
    expect(screen.getByText('0:00')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeDisabled();
  });

  it('counts after the first interaction', () => {
    render(<Game puzzle={puzzle} solution={solution} />);
    fireEvent.click(cell());
    elapse(3000);
    expect(screen.getByText('0:03')).toBeInTheDocument();
  });

  it('continues from the time already played when resuming', () => {
    render(<Game puzzle={puzzle} solution={solution} initialElapsedMs={65_000} />);
    expect(screen.getByText('1:05')).toBeInTheDocument();
    elapse(2000);
    expect(screen.getByText('1:07')).toBeInTheDocument();
  });

  it('does not count while the page is hidden', () => {
    render(<Game puzzle={puzzle} solution={solution} />);
    fireEvent.click(cell());
    elapse(2000);
    setVisibility('hidden');
    elapse(60_000);
    setVisibility('visible');
    elapse(1000);
    expect(screen.getByText('0:03')).toBeInTheDocument();
  });

  it('does not count a time the app was frozen without saying it was hidden', () => {
    render(<Game puzzle={puzzle} solution={solution} />);
    fireEvent.click(cell());
    elapse(2000);
    // A locked phone: the clock moves on while nothing in the page runs, and no event is sent.
    vi.setSystemTime(Date.now() + 600_000);
    // The first look after waking finds the gap; the clock runs on from there.
    elapse(1250);
    expect(screen.getByText('0:03')).toBeInTheDocument();
  });

  it('reports the elapsed time as it changes', () => {
    const onStateChange = vi.fn();
    render(
      <Game
        puzzle={puzzle}
        solution={solution}
        initialElapsedMs={10_000}
        onStateChange={onStateChange}
      />,
    );
    elapse(2000);
    expect(onStateChange).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ elapsedMs: 12_000 }),
    );
  });
});

describe('pause', () => {
  it('hides the board, stops the clock and offers a way back', () => {
    render(<Game puzzle={puzzle} solution={solution} />);
    fireEvent.click(cell());
    elapse(2000);
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByText('Paused')).toBeInTheDocument();
    // The stylesheet is not loaded here, so check the flag that hides it and removes it from the tab order.
    const frame = cell().closest('[data-hidden]');
    expect(frame).not.toBeNull();
    expect(frame).toHaveAttribute('inert');
    elapse(30_000);
    fireEvent.click(screen.getByRole('button', { name: /Tap to resume/ }));
    expect(screen.queryByText('Paused')).not.toBeInTheDocument();
    expect(screen.getByText('0:02')).toBeInTheDocument();
    elapse(1000);
    expect(screen.getByText('0:03')).toBeInTheDocument();
  });

  it('ignores the keyboard while paused', () => {
    render(<Game puzzle={puzzle} solution={solution} />);
    fireEvent.click(cell());
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    fireEvent.keyDown(window, { key: wrong });
    fireEvent.click(screen.getByRole('button', { name: /Tap to resume/ }));
    expect(cell()).toHaveAccessibleName(`Row ${row}, column ${col}, empty`);
  });
});

describe('mistakes', () => {
  it('counts a wrong digit and not a right one', () => {
    render(<Game puzzle={puzzle} solution={solution} />);
    expect(screen.getByText('0 mistakes')).toBeInTheDocument();
    place(right);
    expect(screen.getByText('0 mistakes')).toBeInTheDocument();
    place(wrong);
    expect(screen.getByText('1 mistake')).toBeInTheDocument();
  });

  it('keeps the count after undo', () => {
    render(<Game puzzle={puzzle} solution={solution} />);
    place(wrong);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByText('1 mistake')).toBeInTheDocument();
  });

  it('starts from the mistakes already made when resuming', () => {
    render(<Game puzzle={puzzle} solution={solution} initialMistakes={2} />);
    expect(screen.getByText('2 mistakes')).toBeInTheDocument();
  });

  it('vibrates on a mistake unless the setting is off', () => {
    const vibrate = vi.fn();
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
    const { unmount } = render(<Game puzzle={puzzle} solution={solution} />);
    place(wrong);
    expect(vibrate).toHaveBeenCalledTimes(1);
    unmount();

    vibrate.mockClear();
    setSettings({ haptics: false });
    render(<Game puzzle={puzzle} solution={solution} />);
    place(wrong);
    expect(vibrate).not.toHaveBeenCalled();
  });
});

describe('three strikes', () => {
  it('does nothing about mistakes while the setting is off', () => {
    render(<Game puzzle={puzzle} solution={solution} initialMistakes={5} />);
    expect(screen.queryByText('Game over')).not.toBeInTheDocument();
  });

  it('ends the game on the third mistake and says so', () => {
    setSettings({ threeStrikes: true });
    const onFailed = vi.fn();
    render(<Game puzzle={puzzle} solution={solution} initialMistakes={2} onFailed={onFailed} />);
    expect(screen.getByText('Mistakes 2 of 3')).toBeInTheDocument();
    place(wrong);
    expect(screen.getByRole('alert')).toHaveTextContent('Game over');
    expect(screen.getByRole('alert')).toHaveTextContent('Three strikes');
    expect(onFailed).toHaveBeenCalledTimes(1);
    expect(onFailed).toHaveBeenCalledWith(expect.objectContaining({ mistakes: 3 }));
  });

  it('stops the clock once the game is over', () => {
    setSettings({ threeStrikes: true });
    render(
      <Game puzzle={puzzle} solution={solution} initialMistakes={2} initialElapsedMs={4000} />,
    );
    place(wrong);
    elapse(10_000);
    expect(screen.getByRole('alert')).toHaveTextContent('0:04');
  });
});

describe('hints', () => {
  function hintButton(left: number): HTMLElement {
    return screen.getByRole('button', { name: `Hint, ${left} remaining` });
  }

  it('reveals the digit in the selected cell and shows the count going down', () => {
    render(<Game puzzle={puzzle} solution={solution} />);
    expect(hintButton(3)).toBeEnabled();
    fireEvent.click(cell());
    fireEvent.click(hintButton(3));
    expect(cell()).toHaveAccessibleName(`Row ${row}, column ${col}, ${right}, hint`);
    expect(hintButton(2)).toBeInTheDocument();
  });

  it('does not count as a mistake and replaces a wrong entry', () => {
    render(<Game puzzle={puzzle} solution={solution} />);
    place(wrong);
    fireEvent.click(hintButton(3));
    expect(cell()).toHaveAccessibleName(`Row ${row}, column ${col}, ${right}, hint`);
    expect(screen.getByText('1 mistake')).toBeInTheDocument();
  });

  it('disables the button once the three hints are used', () => {
    render(<Game puzzle={puzzle} solution={solution} />);
    for (let left = 3; left > 0; left--) {
      fireEvent.keyDown(window, { key: 'Escape' }); // nothing selected: the hint picks a cell
      fireEvent.click(hintButton(left));
    }
    expect(hintButton(0)).toBeDisabled();
  });

  it('refuses a hint on a given cell without using one', () => {
    render(<Game puzzle={puzzle} solution={solution} />);
    fireEvent.click(screen.getByRole('button', { name: /^Row 1, column 1,/ }));
    fireEvent.click(hintButton(3));
    expect(hintButton(3)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/Pick an empty or wrong cell/);
  });

  it('locks the hint cell against erasing and overwriting', () => {
    render(<Game puzzle={puzzle} solution={solution} />);
    fireEvent.click(cell());
    fireEvent.click(hintButton(3));
    fireEvent.click(screen.getByRole('button', { name: 'Erase' }));
    fireEvent.click(pad(wrong));
    expect(cell()).toHaveAccessibleName(`Row ${row}, column ${col}, ${right}, hint`);
  });

  it('starts from the hints already used when resuming', () => {
    const resumed = { ...createGame(puzzle), hintsUsed: 3 };
    render(<Game puzzle={puzzle} solution={solution} initialState={resumed} />);
    expect(hintButton(0)).toBeDisabled();
  });

  it('is unavailable without a solution', () => {
    render(<Game puzzle={puzzle} />);
    expect(hintButton(3)).toBeDisabled();
  });
});
