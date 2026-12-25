import { hash, verify } from '@node-rs/argon2';
import { COMMON_PASSWORDS } from './commonPasswords';

/**
 * Argon2id (the library's default) with 64 MiB and three passes: well above the OWASP minimum of
 * 19 MiB and two, and still a fraction of a second in a serverless function.
 */
const OPTIONS = { memoryCost: 64 * 1024, timeCost: 3, parallelism: 1 };

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

let decoy: Promise<string> | undefined;

/**
 * True when `password` matches `stored`. Without a stored hash (no such user) it still does the
 * same work, so the time taken does not say whether the username exists.
 */
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  decoy ??= hashPassword('no account has this password');
  const matches = await verify(stored ?? (await decoy), password);
  return stored !== null && matches;
}

export function isCommonPassword(password: string): boolean {
  return COMMON_PASSWORDS.has(password.toLowerCase());
}
