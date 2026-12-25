import { ACHIEVEMENTS, computeMetrics, evaluate } from '@sudoku/shared';
import type { AchievementDefinition, AchievementMetrics } from '@sudoku/shared';
import type { GameStore } from '../../games/gameStore/gameStore';
import type { AchievementStore, StoredUnlock } from '../achievementStore/achievementStore';
import { calendar } from '../calendar';

export interface AwardStores {
  games: Pick<GameStore, 'list'>;
  achievements: AchievementStore;
}

export interface AwardOptions {
  /** The game that was just saved, when there was only one. */
  gameId?: string | undefined;
  now?: number;
  definitions?: readonly AchievementDefinition[];
}

/** Measures what the account holds, with the same code the app uses on its own games. */
export async function accountMetrics(
  userId: string,
  { games, achievements }: AwardStores,
  now = Date.now(),
): Promise<AchievementMetrics> {
  const [finished, { themesTried, timeZone }] = await Promise.all([
    games.list(userId),
    achievements.profile(userId),
  ]);
  const dayOf = (timeZone !== null && calendar(timeZone)) || calendar('UTC');
  return computeMetrics(
    {
      games: finished.map((game) => ({ ...game, hintFree: game.hintsUsed === 0 })),
      themesTried,
    },
    { now, ...(dayOf ? { dayOf } : {}) },
  );
}

/** Unlocks everything the account has earned and does not yet hold, and returns those. */
export async function awardAchievements(
  userId: string,
  stores: AwardStores,
  { gameId, now = Date.now(), definitions = ACHIEVEMENTS }: AwardOptions = {},
): Promise<StoredUnlock[]> {
  const [metrics, held] = await Promise.all([
    accountMetrics(userId, stores, now),
    stores.achievements.list(userId),
  ]);
  const fresh = evaluate(definitions, metrics, new Set(held.map((unlock) => unlock.code)));
  return stores.achievements.add(
    userId,
    fresh.map(({ code }) => ({ code, unlockedAt: now, gameId: gameId ?? null })),
  );
}

export interface BackfillReport {
  players: number;
  /** How many players were newly given each achievement. */
  awarded: Record<string, number>;
}

/** Re-evaluates every player, for after the catalogue changes. Running it again awards nothing. */
export async function backfillAchievements(
  stores: AwardStores,
  options: AwardOptions = {},
): Promise<BackfillReport> {
  const ids = await stores.achievements.userIds();
  const awarded: Record<string, number> = {};
  for (const id of ids) {
    for (const { code } of await awardAchievements(id, stores, options)) {
      awarded[code] = (awarded[code] ?? 0) + 1;
    }
  }
  return { players: ids.length, awarded };
}
