import { useCallback, useEffect, useState } from 'react';
import { loadSettings, saveSettings } from './settings';
import type { Settings } from './settings';

export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const [settings, setSettings] = useState<Settings>(() => loadSettings(window.localStorage));

  useEffect(() => {
    saveSettings(window.localStorage, settings);
  }, [settings]);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((current) => ({ ...current, ...patch }));
  }, []);

  return [settings, update];
}
