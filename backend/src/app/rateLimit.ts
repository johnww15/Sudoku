import type { Context } from 'hono';
import type { AccountStore } from '../auth/accountStore/accountStore';
import { sha256 } from '../auth/currentAccount';
import { fail } from './fail';

const MINUTE = 60 * 1000;

/** How many requests each key may make within its window. */
export const LIMITS = {
  loginByUsername: { max: 5, windowMs: 15 * MINUTE },
  loginByAddress: { max: 20, windowMs: 15 * MINUTE },
  registerByAddress: { max: 5, windowMs: 60 * MINUTE },
  registerByUsername: { max: 5, windowMs: 60 * MINUTE },
  /** Changing the password or deleting the account, each of which checks the password. */
  passwordByAccount: { max: 5, windowMs: 15 * MINUTE },
  /** Far above play and a refill of the offline pool; it slows copying the whole puzzle pool. */
  puzzlesByAddress: { max: 120, windowMs: 10 * MINUTE },
  /** Saving games, achievements and settings, counted together. */
  writesByAccount: { max: 120, windowMs: 10 * MINUTE },
} as const;

/** Vercel sets these itself, so a caller cannot choose them there. */
export function address(c: Context): string {
  return (
    c.req.header('x-real-ip') ?? c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  );
}

/** Counts the request and says whether it is within the limit. */
export async function allowed(
  store: AccountStore,
  name: keyof typeof LIMITS,
  subject: string,
): Promise<boolean> {
  const { max, windowMs } = LIMITS[name];
  // Hashed so the table holds no addresses or usernames as they are.
  return (await store.countAttempt(`${name}:${sha256(subject)}`, windowMs)) <= max;
}

export const tooMany = (c: Context) =>
  fail(c, 429, 'rate_limited', 'Too many attempts. Wait a few minutes, then try again.');
