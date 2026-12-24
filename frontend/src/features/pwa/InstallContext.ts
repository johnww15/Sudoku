import { createContext, useContext } from 'react';

export type InstallResult = 'accepted' | 'dismissed' | 'unavailable';

export interface InstallApi {
  /** True when the app is already running from the home screen. */
  installed: boolean;
  /** True when the browser has offered its install dialog and `install` can open it. */
  canPrompt: boolean;
  /** iPhone and iPad have no install dialog; the player has to use the share sheet. */
  ios: boolean;
  /** Opens the browser's install dialog, from a tap. 'unavailable' when it cannot. */
  install: () => Promise<InstallResult>;
}

/** Without a provider (as in most tests) nothing can be installed. */
export const InstallContext = createContext<InstallApi>({
  installed: false,
  canPrompt: false,
  ios: false,
  install: () => Promise.resolve('unavailable'),
});

export function useInstall(): InstallApi {
  return useContext(InstallContext);
}
