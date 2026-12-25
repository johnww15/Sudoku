import { achievementsResponseSchema } from '@sudoku/shared/responses';
import type { AchievementsResponse } from '@sudoku/shared/responses';
import type { SyncAchievementsBody } from '@sudoku/shared/api';

/** Tells the account what this device knows and returns everything the account then holds. */
export async function syncAchievements(body: SyncAchievementsBody): Promise<AchievementsResponse> {
  const response = await fetch('/api/achievements', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Achievements answered ${response.status}`);
  return achievementsResponseSchema.parse(await response.json());
}
