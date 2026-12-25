import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { isIos, isStandalone } from '../install/install';
import { InstallContext } from '../InstallContext';
import type { InstallApi, InstallResult } from '../InstallContext';

/** The browser's install event, which TypeScript's DOM types do not include. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Holds the browser's install event for the whole app. It fires once, soon after the page loads,
 * so it has to be caught above the routes: the Home hint and the Settings button are different
 * pages and both need it.
 */
export function InstallProvider({ children }: { children: ReactNode }) {
  const [event, setEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(() => isStandalone());
  const [ios] = useState(() => isIos());

  useEffect(() => {
    const onPrompt = (e: Event) => {
      // Keep the event so a tap can open the dialog later, instead of the browser's own mini-bar.
      e.preventDefault();
      setEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setEvent(null);
      setInstalled(true);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = useCallback(async (): Promise<InstallResult> => {
    if (!event) return 'unavailable';
    await event.prompt();
    const { outcome } = await event.userChoice;
    // The event can only be used once; the browser fires a new one if the app can still be installed.
    setEvent(null);
    return outcome;
  }, [event]);

  const value = useMemo<InstallApi>(
    () => ({ installed, canPrompt: event !== null, ios, install }),
    [installed, event, ios, install],
  );
  return <InstallContext.Provider value={value}>{children}</InstallContext.Provider>;
}
