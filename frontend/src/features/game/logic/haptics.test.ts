import { afterEach, describe, expect, it, vi } from 'vitest';
import { vibrate } from './haptics';

describe('vibrate', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('buzzes when enabled and the device can', () => {
    const buzz = vi.fn();
    vi.stubGlobal('navigator', { vibrate: buzz });
    vibrate(60, true);
    expect(buzz).toHaveBeenCalledWith(60);
  });

  it('stays quiet when the setting is off', () => {
    const buzz = vi.fn();
    vi.stubGlobal('navigator', { vibrate: buzz });
    vibrate(60, false);
    expect(buzz).not.toHaveBeenCalled();
  });

  it('does nothing on a device without vibration', () => {
    vi.stubGlobal('navigator', {});
    expect(() => {
      vibrate(60, true);
    }).not.toThrow();
  });
});
