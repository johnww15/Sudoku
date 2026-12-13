import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, SETTINGS_STORAGE_KEY, loadSettings, saveSettings } from './settings';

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
    const custom = {
      peerHighlight: false,
      conflictHighlight: false,
      digitFirst: true,
      clearPeerNotes: false,
      threeStrikes: true,
      haptics: false,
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
      peerHighlight: false,
      conflictHighlight: DEFAULT_SETTINGS.conflictHighlight,
      digitFirst: true,
      clearPeerNotes: DEFAULT_SETTINGS.clearPeerNotes,
      threeStrikes: DEFAULT_SETTINGS.threeStrikes,
      haptics: DEFAULT_SETTINGS.haptics,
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
