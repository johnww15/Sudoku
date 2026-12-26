import { useEffect } from 'react';
import { fetchPreferences, putPreferences } from '../../../api/preferences';
import { reportFailure } from '../../../logic/reportFailure/reportFailure';
import { useAccount } from '../../account/useAccount/useAccount';
import { loadUpdatedAt, parseSettings } from '../../settings/settings/settings';
import { adoptSettings, useSettings } from '../../settings/useSettings/useSettings';

/**
 * Keeps a signed-in player's settings the same on their devices; the last change wins. Settings
 * apply on this device at once, so being offline only delays the copy. It renders nothing.
 */
export function PreferencesSync() {
  const username = useAccount().user?.username;
  const [settings] = useSettings();

  useEffect(() => {
    if (username === undefined) return;
    let superseded = false;
    const sync = () => {
      (async () => {
        const updatedAt = loadUpdatedAt(window.localStorage);
        // A device where nothing was ever changed has nothing to offer.
        const { preferences } =
          updatedAt === 0
            ? await fetchPreferences()
            : await putPreferences({ username, settings: { ...settings }, updatedAt });
        // A change made while waiting is newer still, and has its own turn.
        if (superseded || !preferences) return;
        if (preferences.updatedAt > loadUpdatedAt(window.localStorage)) {
          adoptSettings(parseSettings(preferences.settings), preferences.updatedAt);
        }
      })().catch(reportFailure('bring settings up to date'));
    };
    sync();
    window.addEventListener('online', sync);
    return () => {
      superseded = true;
      window.removeEventListener('online', sync);
    };
  }, [username, settings]);

  return null;
}
