import { and, eq, gt, lt, sql } from 'drizzle-orm';
import type { Database } from '../../db/db';
import { authLimits, sessions, users } from '../../db/schema';

export interface Account {
  id: string;
  username: string;
}

/** What the account endpoints need from storage; tests substitute an in-memory version. */
export interface AccountStore {
  /** Null when the username is taken, whatever its case. */
  createUser(username: string, passwordHash: string): Promise<Account | null>;
  findUser(username: string): Promise<(Account & { passwordHash: string }) | null>;
  setPassword(userId: string, passwordHash: string): Promise<void>;
  /** Removes the account and, by cascade, everything filed under it. */
  deleteUser(userId: string): Promise<void>;
  /** Also notes the login and drops the user's expired sessions. */
  createSession(session: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    userAgent: string | null;
  }): Promise<void>;
  /** The account behind an unexpired session. */
  findSession(tokenHash: string): Promise<Account | null>;
  deleteSession(tokenHash: string): Promise<void>;
  /** Logs the user out on every device. */
  deleteUserSessions(userId: string): Promise<void>;
  /** Counts one attempt against `key` and returns how many its current window has had. */
  countAttempt(key: string, windowMs: number): Promise<number>;
  clearAttempts(key: string): Promise<void>;
}

const sameName = (username: string) => sql`lower(${users.username}) = lower(${username})`;

/** `getDb` is called per request so nothing connects until the first one. */
export function createAccountStore(getDb: () => Database): AccountStore {
  return {
    async createUser(username, passwordHash) {
      const [created] = await getDb()
        .insert(users)
        .values({ username, passwordHash })
        .onConflictDoNothing()
        .returning({ id: users.id, username: users.username });
      return created ?? null;
    },

    async findUser(username) {
      const [found] = await getDb()
        .select({ id: users.id, username: users.username, passwordHash: users.passwordHash })
        .from(users)
        .where(sameName(username));
      return found ?? null;
    },

    async setPassword(userId, passwordHash) {
      await getDb().update(users).set({ passwordHash }).where(eq(users.id, userId));
    },

    async deleteUser(userId) {
      await getDb().delete(users).where(eq(users.id, userId));
    },

    async createSession({ userId, tokenHash, expiresAt, userAgent }) {
      const db = getDb();
      await db
        .delete(sessions)
        .where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, new Date())));
      // Old rate-limit counters are dropped here; the longest window is an hour.
      await db
        .delete(authLimits)
        .where(lt(authLimits.windowStart, new Date(Date.now() - 24 * 60 * 60 * 1000)));
      await db.insert(sessions).values({ userId, tokenHash, expiresAt, userAgent });
      await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, userId));
    },

    async findSession(tokenHash) {
      const [found] = await getDb()
        .select({ id: users.id, username: users.username })
        .from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())));
      return found ?? null;
    },

    async deleteSession(tokenHash) {
      await getDb().delete(sessions).where(eq(sessions.tokenHash, tokenHash));
    },

    async deleteUserSessions(userId) {
      await getDb().delete(sessions).where(eq(sessions.userId, userId));
    },

    async countAttempt(key, windowMs) {
      const now = new Date();
      const expired = sql`${authLimits.windowStart} <= ${new Date(now.getTime() - windowMs).toISOString()}`;
      // One statement, so attempts made at the same moment are all counted.
      const [row] = await getDb()
        .insert(authLimits)
        .values({ key, count: 1, windowStart: now })
        .onConflictDoUpdate({
          target: authLimits.key,
          set: {
            count: sql`case when ${expired} then 1 else ${authLimits.count} + 1 end`,
            windowStart: sql`case when ${expired} then excluded.window_start else ${authLimits.windowStart} end`,
          },
        })
        .returning({ count: authLimits.count });
      return row?.count ?? 1;
    },

    async clearAttempts(key) {
      await getDb().delete(authLimits).where(eq(authLimits.key, key));
    },
  };
}
