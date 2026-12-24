import { beforeEach, describe, expect, it } from 'vitest';
import {
  DISMISSAL_DAYS,
  INSTALL_DISMISSED_KEY,
  isIos,
  rememberDismissal,
  wasDismissedRecently,
} from './install';

const DAY = 24 * 60 * 60 * 1000;

describe('isIos', () => {
  it('recognises iPhone and iPad', () => {
    expect(isIos('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 5)).toBe(true);
    expect(isIos('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', 5)).toBe(true);
  });

  it('recognises an iPad that reports itself as a Mac, but not a real Mac', () => {
    expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
    expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false);
  });

  it('does not match Android or Windows', () => {
    expect(isIos('Mozilla/5.0 (Linux; Android 14; Pixel 8)', 5)).toBe(false);
    expect(isIos('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0)).toBe(false);
  });
});

describe('install dismissal', () => {
  beforeEach(() => localStorage.clear());

  it('is not dismissed by default', () => {
    expect(wasDismissedRecently()).toBe(false);
  });

  it('stays dismissed for the stated number of days, then expires', () => {
    rememberDismissal(1_000);
    expect(wasDismissedRecently(1_000 + (DISMISSAL_DAYS - 1) * DAY)).toBe(true);
    expect(wasDismissedRecently(1_000 + (DISMISSAL_DAYS + 1) * DAY)).toBe(false);
  });

  it('ignores a corrupt stored value', () => {
    localStorage.setItem(INSTALL_DISMISSED_KEY, 'not a number');
    expect(wasDismissedRecently()).toBe(false);
  });
});
