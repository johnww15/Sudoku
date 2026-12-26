import type { AchievementDefinition, AchievementEvent } from '@sudoku/shared';
import { createContext, useContext } from 'react';
import type { AccountAchievements } from './store';

export interface AchievementsApi {
  /** Records that something happened and returns whatever it newly unlocked. */
  report(event: AchievementEvent, gameId?: string): Promise<AchievementDefinition[]>;
  /**
   * Keeps what the account holds, or forgets it (null). Of the `announce` codes, those this
   * device did not already know are shown to the player.
   */
  adopt: (account: AccountAchievements | null, announce: readonly string[]) => Promise<void>;
}

/** Without a provider (as in most tests) reporting does nothing and unlocks nothing. */
export const AchievementsContext = createContext<AchievementsApi>({
  report: () => Promise.resolve([]),
  adopt: () => Promise.resolve(),
});

export function useAchievements(): AchievementsApi {
  return useContext(AchievementsContext);
}
