/** Set once the Home hint about installing has been shown, so it appears a single time. */
export const INSTALL_HINT_SEEN_KEY = 'sudoku.install-hint-seen';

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

export function wasHintSeen(): boolean {
  try {
    return localStorage.getItem(INSTALL_HINT_SEEN_KEY) !== null;
  } catch {
    return false;
  }
}

export function markHintSeen(): void {
  try {
    localStorage.setItem(INSTALL_HINT_SEEN_KEY, '1');
  } catch {
    // Storage can be unavailable (private mode); the hint then simply shows again next visit.
  }
}
