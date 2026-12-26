import { GAMES_MAX_BATCH } from '@sudoku/shared/limits';
import {
  errorResponseSchema,
  saveGamesResponseSchema,
  statsResponseSchema,
} from '@sudoku/shared/responses';
import type { GameDto, SaveGamesResponse, StatsResponse } from '@sudoku/shared/responses';

export const BATCH_SIZE = GAMES_MAX_BATCH;

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Saves up to `BATCH_SIZE` games to the account of `username`. Saving one twice is harmless. */
export async function sendGames(
  username: string,
  games: readonly GameDto[],
): Promise<SaveGamesResponse> {
  const single = games.length === 1 ? games[0] : undefined;
  const response = await fetch(single ? '/api/games' : '/api/games/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, timeZone: timeZone(), games }),
  });
  const body: unknown = await response.json().catch(() => null);
  // One game on its own is refused with an error; sending it again would not help.
  if (single && response.status === 400) {
    const refusal = errorResponseSchema.parse(body);
    const rejected = [{ id: single.id, reason: refusal.error.message }];
    return { accepted: [], rejected, unlocked: [] };
  }
  if (!response.ok) throw new Error(`Saving games answered ${response.status}`);
  return saveGamesResponseSchema.parse(body);
}

export async function fetchStats(): Promise<StatsResponse> {
  const query = new URLSearchParams({ timeZone: timeZone() });
  const response = await fetch(`/api/stats?${query.toString()}`);
  if (!response.ok) throw new Error(`Statistics answered ${response.status}`);
  return statsResponseSchema.parse(await response.json());
}
