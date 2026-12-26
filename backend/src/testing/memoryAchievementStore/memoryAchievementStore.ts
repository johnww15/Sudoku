import type {
  AchievementProfile,
  AchievementStore,
  NewUnlock,
} from '../../achievements/achievementStore/achievementStore';

/** For tests that need the behaviour of the store without a database. */
export function createMemoryAchievementStore(userIds: readonly string[] = ['u1']) {
  const profiles = new Map<string, AchievementProfile>();
  const rows = new Map<string, Map<string, NewUnlock>>();
  const held = (userId: string) => {
    const unlocks = rows.get(userId) ?? new Map<string, NewUnlock>();
    rows.set(userId, unlocks);
    return unlocks;
  };
  const profile = (userId: string) => profiles.get(userId) ?? { themesTried: [], timeZone: null };

  const store: AchievementStore = {
    profile: (userId) => Promise.resolve(profile(userId)),
    remember(userId, { themes = [], timeZone }) {
      const before = profile(userId);
      profiles.set(userId, {
        themesTried: [...new Set([...before.themesTried, ...themes])],
        timeZone: timeZone ?? before.timeZone,
      });
      return Promise.resolve();
    },
    list: (userId) =>
      Promise.resolve(
        [...held(userId).values()].map(({ code, unlockedAt }) => ({ code, unlockedAt })),
      ),
    add(userId, unlocks) {
      const fresh = unlocks.filter((unlock) => !held(userId).has(unlock.code));
      for (const unlock of fresh) held(userId).set(unlock.code, unlock);
      return Promise.resolve(fresh.map(({ code, unlockedAt }) => ({ code, unlockedAt })));
    },
    bringForward(userId, code, unlockedAt) {
      const unlock = held(userId).get(code);
      if (unlock && unlockedAt < unlock.unlockedAt) {
        held(userId).set(code, { ...unlock, unlockedAt });
      }
      return Promise.resolve();
    },
    userIds: () => Promise.resolve([...userIds]),
  };
  return { store, rows: held };
}
