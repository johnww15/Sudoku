import { createHash } from 'node:crypto';
import type { Context } from 'hono';
import { getCookie } from 'hono/cookie';
import type { Account, AccountStore } from './accountStore/accountStore';

export const SESSION_COOKIE = 'session';

export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

/** Who is asking, from the session cookie; null for a guest or an expired session. */
export async function currentAccount(c: Context, store: AccountStore): Promise<Account | null> {
  const token = getCookie(c, SESSION_COOKIE);
  return token ? store.findSession(sha256(token)) : null;
}
