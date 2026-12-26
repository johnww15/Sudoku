import { describe, expect, it } from 'vitest';
import { retryDelay } from './backoff';

describe('retryDelay', () => {
  it('doubles each time, up to five minutes', () => {
    expect([0, 1, 2, 3].map(retryDelay)).toEqual([2000, 4000, 8000, 16000]);
    expect(retryDelay(8)).toBe(300_000);
    expect(retryDelay(1000)).toBe(300_000);
  });
});
