import { get, set } from 'idb-keyval';
import { createContext, useContext } from 'react';

/** One unlocked achievement. Kept minimal so merging devices later is a union by `code`. */
export interface UnlockRecord {
  code: string;
  unlockedAt: number;
  /** The game that earned it, or null when it came from something else (a theme change). */
  gameId: string | null;
}

export interface AchievementData {
  unlocks: UnlockRecord[];
  /** Themes the player has used. */
  themesTried: string[];
  /** What the signed-in account holds, kept so it shows offline and is not announced again. */
  account?: AccountAchievements;
}

export interface AccountAchievements {
  username: string;
  unlocks: { code: string; unlockedAt: number }[];
  progress: Record<string, number>;
}

/** Every achievement already unlocked, on this device or on the account. */
export function unlockedCodes({ unlocks, account }: AchievementData): Set<string> {
  return new Set([...unlocks, ...(account?.unlocks ?? [])].map((entry) => entry.code));
}

export interface AchievementStore {
  load(): Promise<AchievementData>;
  save(data: AchievementData): Promise<void>;
}

const KEY = 'achievements';
const empty = (): AchievementData => ({ unlocks: [], themesTried: [] });

function isUnlock(value: unknown): value is UnlockRecord {
  if (typeof value !== 'object' || value === null) return false;
  const u = value as Record<string, unknown>;
  return (
    typeof u.code === 'string' &&
    typeof u.unlockedAt === 'number' &&
    (typeof u.gameId === 'string' || u.gameId === null)
  );
}

export function parseAchievementData(value: unknown): AchievementData {
  if (typeof value !== 'object' || value === null) return empty();
  const data = value as Record<string, unknown>;
  const seen = new Set<string>();
  const unlocks = (Array.isArray(data.unlocks) ? data.unlocks : [])
    .filter(isUnlock)
    .filter((entry) => !seen.has(entry.code) && seen.add(entry.code));
  const themesTried = Array.isArray(data.themesTried)
    ? data.themesTried.filter((id): id is string => typeof id === 'string')
    : [];
  const account = parseAccount(data.account);
  return { unlocks, themesTried, ...(account ? { account } : {}) };
}

function parseAccount(value: unknown): AccountAchievements | undefined {
  const account = value as Partial<AccountAchievements> | null | undefined;
  if (typeof account?.username !== 'string' || !Array.isArray(account.unlocks)) return undefined;
  return {
    username: account.username,
    unlocks: account.unlocks,
    progress: { ...account.progress },
  };
}

/** Keeps unlocks in IndexedDB, falling back to memory where it is unavailable (private windows). */
export function createIndexedDbAchievementStore(): AchievementStore {
  let memory = empty();
  return {
    async load() {
      try {
        const stored = await get<unknown>(KEY);
        if (stored !== undefined) memory = parseAchievementData(stored);
      } catch {
        // storage unavailable; use what we have in memory
      }
      return memory;
    },
    async save(data) {
      memory = data;
      try {
        await set(KEY, data);
      } catch {
        // keep the in-memory copy
      }
    },
  };
}

export function createMemoryAchievementStore(initial?: Partial<AchievementData>): AchievementStore {
  let data: AchievementData = { ...empty(), ...initial };
  return {
    load: () => Promise.resolve(data),
    save(next) {
      data = next;
      return Promise.resolve();
    },
  };
}

export const AchievementStoreContext = createContext<AchievementStore>(
  createIndexedDbAchievementStore(),
);

export function useAchievementStore(): AchievementStore {
  return useContext(AchievementStoreContext);
}
