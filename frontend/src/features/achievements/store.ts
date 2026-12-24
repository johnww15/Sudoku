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
  return { unlocks, themesTried };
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

export const ACHIEVEMENTS_QUERY_KEY = ['achievements'] as const;
