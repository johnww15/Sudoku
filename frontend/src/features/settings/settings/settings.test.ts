import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  SETTINGS_VERSION,
  loadSettings,
  saveSettings,
} from './settings';
import type { Settings } from './settings';

function fakeStorage(initial?: string) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(SETTINGS_STORAGE_KEY, initial);
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

describe('settings storage', () => {
  it('returns defaults when nothing is stored', () => {
    expect(loadSettings(fakeStorage())).toEqual(DEFAULT_SETTINGS);
  });

  it('round-trips saved settings', () => {
    const storage = fakeStorage();
    const custom: Settings = {
      theme: 'amoled',
      palette: 'plum',
      font: 'atkinson',
      peerHighlight: false,
      conflictHighlight: false,
      digitFirst: true,
      clearPeerNotes: false,
      threeStrikes: true,
      haptics: false,
      boardScale: 'compact',
      digitScale: 'large',
      leftHanded: true,
      motion: 'reduce',
    };
    saveSettings(storage, custom);
    expect(loadSettings(storage)).toEqual(custom);
  });

  it('falls back to defaults for corrupt or unknown data', () => {
    expect(loadSettings(fakeStorage('not json'))).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(fakeStorage('null'))).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(fakeStorage('42'))).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(fakeStorage(JSON.stringify({ version: 99, settings: {} })))).toEqual(
      DEFAULT_SETTINGS,
    );
  });

  it('keeps valid fields and defaults the invalid ones', () => {
    const stored = JSON.stringify({
      version: 1,
      settings: { peerHighlight: false, conflictHighlight: 'yes', digitFirst: true },
    });
    expect(loadSettings(fakeStorage(stored))).toEqual({
      ...DEFAULT_SETTINGS,
      peerHighlight: false,
      digitFirst: true,
    });
  });

  it('does not throw when storage fails', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(loadSettings(broken)).toEqual(DEFAULT_SETTINGS);
    expect(() => {
      saveSettings(broken, DEFAULT_SETTINGS);
    }).not.toThrow();
  });
});

describe('settings migration and validation', () => {
  const stored = (version: number, settings: unknown) => JSON.stringify({ version, settings });

  it('reads a version 1 record, keeping its values and defaulting the new options', () => {
    const v1 = {
      peerHighlight: false,
      conflictHighlight: true,
      digitFirst: true,
      clearPeerNotes: false,
      threeStrikes: true,
      haptics: false,
    };
    expect(loadSettings(fakeStorage(stored(1, v1)))).toEqual({ ...DEFAULT_SETTINGS, ...v1 });
  });

  it('writes the current version', () => {
    const storage = fakeStorage();
    saveSettings(storage, DEFAULT_SETTINGS);
    const raw = JSON.parse(storage.getItem(SETTINGS_STORAGE_KEY) ?? '{}') as { version: number };
    expect(raw.version).toBe(SETTINGS_VERSION);
  });

  it('ignores a version it does not know', () => {
    expect(loadSettings(fakeStorage(stored(SETTINGS_VERSION + 1, { theme: 'dark' })))).toEqual(
      DEFAULT_SETTINGS,
    );
  });

  it('falls back to the default for an unknown or wrongly typed choice', () => {
    const result = loadSettings(
      fakeStorage(
        stored(SETTINGS_VERSION, {
          theme: 'neon',
          boardScale: 3,
          digitScale: 'huge',
          motion: null,
          leftHanded: 'yes',
        }),
      ),
    );
    expect(result).toEqual(DEFAULT_SETTINGS);
  });

  it('accepts every theme the app offers', () => {
    for (const theme of ['system', 'light', 'dark', 'high-contrast', 'amoled']) {
      const result = loadSettings(fakeStorage(stored(SETTINGS_VERSION, { theme })));
      expect(result.theme).toBe(theme);
    }
  });
});
