import { useCallback, useEffect, useState } from 'react';
import { isIos, isStandalone, rememberDismissal, wasDismissedRecently } from '../install/install';

/** The browser's install event, which TypeScript's DOM types do not include. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallMode =
  /** Nothing to offer: already installed, dismissed recently, or the browser cannot install. */
  | 'none'
  /** The browser can show its own install dialog. */
  | 'prompt'
  /** iOS: show "Share, then Add to Home Screen" instructions. */
  | 'ios';

export function useInstallPrompt() {
  const [event, setEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(() => isStandalone() || wasDismissedRecently());
  const [ios] = useState(() => isIos());

  useEffect(() => {
    const onPrompt = (e: Event) => {
      // Keep the event so the card can open the dialog from a tap, instead of the mini-infobar.
      e.preventDefault();
      setEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setEvent(null);
      setHidden(true);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const dismiss = useCallback(() => {
    rememberDismissal();
    setHidden(true);
  }, []);

  const install = useCallback(async () => {
    if (!event) return;
    await event.prompt();
    const { outcome } = await event.userChoice;
    setEvent(null);
    if (outcome === 'dismissed') dismiss();
    else setHidden(true);
  }, [event, dismiss]);

  let mode: InstallMode = 'none';
  if (!hidden) {
    if (event) mode = 'prompt';
    else if (ios) mode = 'ios';
  }
  return { mode, install, dismiss };
}
