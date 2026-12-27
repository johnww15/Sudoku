import { resolveTheme, THEMES } from '@sudoku/shared';
import type { ThemeId } from '@sudoku/shared';
import { useEffect, useSyncExternalStore } from 'react';
import { BOARD_SCALE_FACTOR, DIGIT_SCALE_FACTOR } from '../../settings/settings/settings';
import type { Settings } from '../../settings/settings/settings';
import { useSettings } from '../../settings/useSettings/useSettings';

/** Subscribes to a media query, answering `false` where the browser cannot match media. */
function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      if (typeof window.matchMedia !== 'function') return () => {};
      const list = window.matchMedia(query);
      list.addEventListener('change', notify);
      return () => {
        list.removeEventListener('change', notify);
      };
    },
    () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
    () => false,
  );
}

/** Puts the display settings on the page: theme, handedness, motion and the size options. */
export function applySettings(
  root: HTMLElement,
  settings: Settings,
  device: { dark: boolean; reduceMotion: boolean; moreContrast?: boolean },
): void {
  const theme = resolveTheme(settings.theme, device.dark, device.moreContrast);
  root.dataset.theme = theme;
  root.dataset.palette = settings.palette;
  root.dataset.font = settings.font;
  root.dataset.hand = settings.leftHanded ? 'left' : 'right';
  root.dataset.motion =
    settings.motion === 'system' ? (device.reduceMotion ? 'reduce' : 'full') : settings.motion;
  root.style.setProperty('--board-scale', String(BOARD_SCALE_FACTOR[settings.boardScale]));
  root.style.setProperty('--digit-scale', String(DIGIT_SCALE_FACTOR[settings.digitScale]));

  // The browser's own chrome (the address bar on a phone) follows the theme too.
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.append(meta);
  }
  meta.content = THEMES[theme].tokens['theme-color'];
}

/** The theme actually showing: the chosen one, or light/dark when the setting is System. */
export function useResolvedTheme(): ThemeId {
  const [settings] = useSettings();
  const dark = useMediaQuery('(prefers-color-scheme: dark)');
  const moreContrast = useMediaQuery('(prefers-contrast: more)');
  return resolveTheme(settings.theme, dark, moreContrast);
}

/** Keeps the page in step with the settings and with the device's dark mode and motion setting. */
export function useApplySettings(): void {
  const [settings] = useSettings();
  const dark = useMediaQuery('(prefers-color-scheme: dark)');
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const moreContrast = useMediaQuery('(prefers-contrast: more)');
  useEffect(() => {
    applySettings(document.documentElement, settings, { dark, reduceMotion, moreContrast });
  }, [settings, dark, reduceMotion, moreContrast]);
}
