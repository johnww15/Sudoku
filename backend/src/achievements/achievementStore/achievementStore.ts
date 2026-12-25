import { and, eq, gt } from 'drizzle-orm';
import type { Database } from '../../db/db';
import { userAchievements, users } from '../../db/schema';

export interface StoredUnlock {
  code: string;
  unlockedAt: number;
}

export interface NewUnlock extends StoredUnlock {
  gameId: string | null;
}

/** What the server knows about a player beyond their games. */
export interface AchievementProfile {
  themesTried: string[];
  timeZone: string | null;
}

export interface AchievementStore {
  profile(userId: string): Promise<AchievementProfile>;
  /** Adds to the themes already tried; a time zone replaces the old one. */
  remember(userId: string, news: { themes?: readonly string[]; timeZone?: string }): Promise<void>;
  list(userId: string): Promise<StoredUnlock[]>;
  /** Returns only those not already held, so an achievement is never awarded twice. */
  add(userId: string, unlocks: readonly NewUnlock[]): Promise<StoredUnlock[]>;
  /** Moves an unlock already held to an earlier time; never later, and never creates one. */
  bringForward(userId: string, code: string, unlockedAt: number): Promise<void>;
  userIds(): Promise<string[]>;
}

export function createAchievementStore(getDb: () => Database): AchievementStore {
  const profile = async (userId: string): Promise<AchievementProfile> => {
    const [row] = await getDb()
      .select({ themesTried: users.themesTried, timeZone: users.timeZone })
      .from(users)
      .where(eq(users.id, userId));
    return row ?? { themesTried: [], timeZone: null };
  };

  return {
    profile,

    async remember(userId, { themes = [], timeZone }) {
      const before = await profile(userId);
      const themesTried = [...new Set([...before.themesTried, ...themes])];
      const zone = timeZone ?? before.timeZone;
      if (themesTried.length === before.themesTried.length && zone === before.timeZone) return;
      await getDb().update(users).set({ themesTried, timeZone: zone }).where(eq(users.id, userId));
    },

    async list(userId) {
      const rows = await getDb()
        .select({ code: userAchievements.code, unlockedAt: userAchievements.unlockedAt })
        .from(userAchievements)
        .where(eq(userAchievements.userId, userId))
        .orderBy(userAchievements.unlockedAt, userAchievements.code);
      return rows.map((row) => ({ code: row.code, unlockedAt: row.unlockedAt.getTime() }));
    },

    async add(userId, unlocks) {
      if (unlocks.length === 0) return [];
      const rows = await getDb()
        .insert(userAchievements)
        .values(
          unlocks.map((unlock) => ({ ...unlock, userId, unlockedAt: new Date(unlock.unlockedAt) })),
        )
        .onConflictDoNothing()
        .returning({ code: userAchievements.code, unlockedAt: userAchievements.unlockedAt });
      return rows.map((row) => ({ code: row.code, unlockedAt: row.unlockedAt.getTime() }));
    },

    async bringForward(userId, code, unlockedAt) {
      const earlier = new Date(unlockedAt);
      await getDb()
        .update(userAchievements)
        .set({ unlockedAt: earlier })
        .where(
          and(
            eq(userAchievements.userId, userId),
            eq(userAchievements.code, code),
            gt(userAchievements.unlockedAt, earlier),
          ),
        );
    },

    async userIds() {
      const rows = await getDb().select({ id: users.id }).from(users);
      return rows.map((row) => row.id);
    },
  };
}
