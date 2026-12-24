import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

/** How often an open app asks the server whether a newer version exists. */
export const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

/**
 * Registers the service worker and reports when a new version has been downloaded and is waiting.
 * The page is never reloaded on its own: `applyUpdate` runs only when the player asks for it.
 */
export function useUpdatePrompt() {
  const [ready, setReady] = useState(false);
  const update = useRef<((reload?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    // Development has no service worker; registering one would cache files and hide edits.
    if (!import.meta.env.PROD) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    update.current = registerSW({
      onNeedRefresh: () => setReady(true),
      onRegisteredSW: (_url, registration) => {
        if (registration)
          timer = setInterval(() => {
            // A failed check is expected offline and there is nothing to tell the player: the app
            // keeps running the version it has and asks again at the next interval.
            registration.update().catch(() => {});
          }, UPDATE_CHECK_INTERVAL_MS);
      },
    });
    return () => clearInterval(timer);
  }, []);

  const applyUpdate = useCallback(async () => {
    await update.current?.(true);
  }, []);

  const later = useCallback(() => setReady(false), []);

  return { ready, applyUpdate, later };
}
