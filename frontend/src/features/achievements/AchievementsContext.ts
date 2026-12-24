import type { AchievementDefinition, AchievementEvent } from '@sudoku/shared';
import { createContext, useContext } from 'react';

export interface AchievementsApi {
  /** Records that something happened and returns whatever it newly unlocked. */
  report(event: AchievementEvent, gameId?: string): Promise<AchievementDefinition[]>;
}

/** Without a provider (as in most tests) reporting does nothing and unlocks nothing. */
export const AchievementsContext = createContext<AchievementsApi>({
  report: () => Promise.resolve([]),
});

export function useAchievements(): AchievementsApi {
  return useContext(AchievementsContext);
}
