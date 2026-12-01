import { describe, expect, it } from 'vitest';
import { APP_NAME, formatElapsed } from './index';

describe('formatElapsed', () => {
  it('formats under a minute', () => {
    expect(formatElapsed(0)).toBe('0:00');
    expect(formatElapsed(5_000)).toBe('0:05');
  });

  it('formats minutes and seconds', () => {
    expect(formatElapsed(65_000)).toBe('1:05');
    expect(formatElapsed(599_999)).toBe('9:59');
  });

  it('formats hours', () => {
    expect(formatElapsed(3_600_000)).toBe('1:00:00');
    expect(formatElapsed(3_725_000)).toBe('1:02:05');
  });

  it('clamps negative values to zero', () => {
    expect(formatElapsed(-1_000)).toBe('0:00');
  });
});

describe('APP_NAME', () => {
  it('is defined', () => {
    expect(APP_NAME).toBe('Sudoku');
  });
});
