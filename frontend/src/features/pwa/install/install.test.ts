import { beforeEach, describe, expect, it } from 'vitest';
import { INSTALL_HINT_SEEN_KEY, isIos, markHintSeen, wasHintSeen } from './install';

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

describe('install hint', () => {
  beforeEach(() => localStorage.clear());

  it('has not been seen by default', () => {
    expect(wasHintSeen()).toBe(false);
  });

  it('stays seen once marked', () => {
    markHintSeen();
    expect(localStorage.getItem(INSTALL_HINT_SEEN_KEY)).not.toBeNull();
    expect(wasHintSeen()).toBe(true);
  });
});
