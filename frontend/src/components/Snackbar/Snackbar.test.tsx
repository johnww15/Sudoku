import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Snackbar } from './Snackbar';

const advance = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

describe('Snackbar', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows its message and closes from the close button', () => {
    const onClose = vi.fn();
    render(<Snackbar message="Hello there" onClose={onClose} />);
    expect(screen.getByRole('status')).toHaveTextContent('Hello there');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('only shows an action button when it has a label and a handler', () => {
    const onAction = vi.fn();
    const { rerender } = render(<Snackbar message="m" onClose={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Do it' })).not.toBeInTheDocument();
    rerender(<Snackbar message="m" actionLabel="Do it" onAction={onAction} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Do it' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('closes itself after its duration, and a re-render does not restart the countdown', () => {
    const onClose = vi.fn();
    const { rerender } = render(<Snackbar message="m" durationMs={1000} onClose={onClose} />);
    advance(600);
    rerender(<Snackbar message="m" durationMs={1000} onClose={onClose} />);
    advance(500);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('starts counting again when the message changes', () => {
    const onClose = vi.fn();
    const { rerender } = render(<Snackbar message="one" durationMs={1000} onClose={onClose} />);
    advance(800);
    rerender(<Snackbar message="two" durationMs={1000} onClose={onClose} />);
    advance(800);
    expect(onClose).not.toHaveBeenCalled();
    advance(300);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
