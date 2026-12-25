/**
 * The last account known to be signed in on this device, so that a game finished offline is still
 * queued for it. The session cookie, not this, is what the server trusts.
 */
const KEY = 'sudoku.account';

export function rememberedAccount(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function rememberAccount(username: string | null): void {
  try {
    if (username === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, username);
  } catch {
    // Storage is unavailable (private windows): only games finished online are queued.
  }
}
