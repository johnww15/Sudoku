import { eq, lt } from 'drizzle-orm';
import type { Database } from '../../db/db';
import { userPreferences } from '../../db/schema';
import type { Preferences } from '@sudoku/shared/api';

export interface PreferenceStore {
  get(userId: string): Promise<Preferences | null>;
  /** Keeps whichever was chosen last, and returns it. */
  put(userId: string, preferences: Preferences): Promise<Preferences>;
}

export function createPreferenceStore(getDb: () => Database): PreferenceStore {
  const get = async (userId: string): Promise<Preferences | null> => {
    const [row] = await getDb()
      .select({ settings: userPreferences.settings, updatedAt: userPreferences.updatedAt })
      .from(userPreferences)
      .where(eq(userPreferences.userId, userId));
    return row ? { settings: row.settings, updatedAt: row.updatedAt.getTime() } : null;
  };

  return {
    get,

    async put(userId, preferences) {
      const values = {
        settings: preferences.settings,
        updatedAt: new Date(preferences.updatedAt),
      };
      // One statement, so of two devices writing at once the later choice still wins.
      await getDb()
        .insert(userPreferences)
        .values({ userId, ...values })
        .onConflictDoUpdate({
          target: userPreferences.userId,
          set: values,
          setWhere: lt(userPreferences.updatedAt, values.updatedAt),
        });
      return (await get(userId)) ?? preferences;
    },
  };
}
