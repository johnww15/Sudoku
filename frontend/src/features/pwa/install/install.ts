/** Where the player's "not now" is remembered, so the install card does not nag. */
export const INSTALL_DISMISSED_KEY = 'sudoku.install-dismissed';

/** How long a dismissal lasts before the card may appear again. */
export const DISMISSAL_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/** True when the app is already running from the home screen. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

/**
 * iPhone and iPad, where the browser has no install event and the player has to use the share sheet.
 * iPadOS reports itself as a Mac, so a touch screen is the giveaway there.
 */
export function isIos(
  userAgent: string = navigator.userAgent,
  touchPoints: number = navigator.maxTouchPoints,
): boolean {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return true;
  return /Macintosh/i.test(userAgent) && touchPoints > 1;
}

export function wasDismissedRecently(now: number = Date.now()): boolean {
  try {
    const raw = localStorage.getItem(INSTALL_DISMISSED_KEY);
    if (raw === null) return false;
    const at = Number(raw);
    return Number.isFinite(at) && now - at < DISMISSAL_DAYS * DAY_MS;
  } catch {
    return false;
  }
}

export function rememberDismissal(now: number = Date.now()): void {
  try {
    localStorage.setItem(INSTALL_DISMISSED_KEY, String(now));
  } catch {
    // Storage can be unavailable (private mode); the card then simply shows again next visit.
  }
}
