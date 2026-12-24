import { createGame, SAMPLE_PUZZLE } from '@sudoku/shared';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useGameEvents } from './useGameEvents';

const state = createGame(SAMPLE_PUZZLE.puzzle);
const progress = { elapsedMs: 5000, mistakes: 1, hintsUsed: 0 };

interface Props {
  solved: boolean;
  failed: boolean;
  elapsedMs?: number;
}

function setup(initial: Props) {
  const onStateChange = vi.fn();
  const onSolved = vi.fn();
  const onFailed = vi.fn();
  const view = renderHook(
    (props: Props) =>
      useGameEvents({
        state,
        progress: { ...progress, elapsedMs: props.elapsedMs ?? progress.elapsedMs },
        solved: props.solved,
        failed: props.failed,
        // New functions on every render, as a parent that does not memoise would pass.
        onStateChange: (...args) => {
          onStateChange(...args);
        },
        onSolved: (...args) => {
          onSolved(...args);
        },
        onFailed: (...args) => {
          onFailed(...args);
        },
      }),
    { initialProps: initial },
  );
  return { ...view, onStateChange, onSolved, onFailed };
}

describe('useGameEvents', () => {
  it('reports the state once on mount, with the progress and the failed flag', () => {
    const { onStateChange, onSolved, onFailed } = setup({ solved: false, failed: false });
    expect(onStateChange).toHaveBeenCalledTimes(1);
    expect(onStateChange).toHaveBeenCalledWith(state, { ...progress, failed: false });
    expect(onSolved).not.toHaveBeenCalled();
    expect(onFailed).not.toHaveBeenCalled();
  });

  it('reports again when the clock moves, but not when only the handlers change', () => {
    const { rerender, onStateChange } = setup({ solved: false, failed: false });
    rerender({ solved: false, failed: false });
    expect(onStateChange).toHaveBeenCalledTimes(1);
    rerender({ solved: false, failed: false, elapsedMs: 6000 });
    expect(onStateChange).toHaveBeenCalledTimes(2);
  });

  it('calls onSolved once, with the latest progress, when the game is solved', () => {
    const { rerender, onSolved } = setup({ solved: false, failed: false });
    rerender({ solved: true, failed: false });
    rerender({ solved: true, failed: false });
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(onSolved).toHaveBeenCalledWith(progress);
  });

  it('calls onFailed once when the game is failed', () => {
    const { rerender, onFailed } = setup({ solved: false, failed: false });
    rerender({ solved: false, failed: true });
    rerender({ solved: false, failed: true });
    expect(onFailed).toHaveBeenCalledTimes(1);
    expect(onFailed).toHaveBeenCalledWith(progress);
  });
});
