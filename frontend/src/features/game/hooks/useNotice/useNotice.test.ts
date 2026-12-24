import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NOTICE_MS, useNotice } from './useNotice';

describe('useNotice', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('starts empty, shows a message, and clears it after the delay', () => {
    const { result } = renderHook(() => useNotice());
    expect(result.current[0]).toBeNull();
    act(() => result.current[1]('No hint available'));
    expect(result.current[0]).toBe('No hint available');
    act(() => {
      vi.advanceTimersByTime(NOTICE_MS - 1);
    });
    expect(result.current[0]).toBe('No hint available');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current[0]).toBeNull();
  });

  it('restarts the countdown when the message changes', () => {
    const { result } = renderHook(() => useNotice());
    act(() => result.current[1]('first'));
    act(() => {
      vi.advanceTimersByTime(NOTICE_MS - 100);
    });
    act(() => result.current[1]('second'));
    act(() => {
      vi.advanceTimersByTime(NOTICE_MS - 100);
    });
    expect(result.current[0]).toBe('second');
  });

  it('can be cleared straight away', () => {
    const { result } = renderHook(() => useNotice());
    act(() => result.current[1]('hello'));
    act(() => result.current[1](null));
    expect(result.current[0]).toBeNull();
  });
});
