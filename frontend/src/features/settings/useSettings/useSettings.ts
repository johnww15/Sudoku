import { useCallback, useSyncExternalStore } from 'react';
import { loadSettings, saveSettings, SETTINGS_STORAGE_KEY } from '../settings/settings';
import type { Settings } from '../settings/settings';

/**
 * One shared copy of the settings for the whole page, read from `localStorage`, so the settings
 * screen, the in-game panel and the theme code always agree and a change shows up everywhere at
 * once (and in other tabs).
 */
let cached: Settings | null = null;
let cachedRaw: string | null | undefined;
const listeners = new Set<() => void>();

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(SETTINGS_STORAGE_KEY);
  } catch {
    return null;
  }
}

function getSettings(): Settings {
  const raw = readRaw();
  if (cached === null || raw !== cachedRaw) {
    cached = loadSettings(window.localStorage);
    cachedRaw = raw;
  }
  return cached;
}

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === SETTINGS_STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function store(next: Settings, updatedAt: number) {
  saveSettings(window.localStorage, next, updatedAt);
  // Keep the new value even where storage refused it, so it still applies for this session.
  cached = next;
  cachedRaw = readRaw();
  notify();
}

function updateSettings(patch: Partial<Settings>) {
  store({ ...getSettings(), ...patch }, Date.now());
}

/** Takes on settings chosen elsewhere, keeping the time they were chosen. */
export function adoptSettings(settings: Settings, updatedAt: number) {
  store(settings, updatedAt);
}

export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const settings = useSyncExternalStore(subscribe, getSettings, getSettings);
  const update = useCallback((patch: Partial<Settings>) => {
    updateSettings(patch);
  }, []);
  return [settings, update];
}
