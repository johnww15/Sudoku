import { computeStats } from '@sudoku/shared';
import { saveGamesBodySchema, statsQuerySchema } from '@sudoku/shared/api';
import type { FinishedGame, SaveGamesResponse, StatsResponse } from '@sudoku/shared/api';
import type { Context, Hono } from 'hono';
import type { BlankEnv, BlankSchema } from 'hono/types';
import { awardAchievements } from '../../achievements/award/award';
import type { AchievementStore } from '../../achievements/achievementStore/achievementStore';
import { calendar } from '../../achievements/calendar';
import { fail } from '../../app/fail';
import { batchBody, sameOriginJson } from '../../app/guards';
import { logError } from '../../app/log';
import { allowed, tooMany } from '../../app/rateLimit';
import type { AccountStore } from '../../auth/accountStore/accountStore';
import { currentAccount } from '../../auth/currentAccount';
import type { GameStore } from '../gameStore/gameStore';
import { validateGame } from '../validateGame/validateGame';

/** Far more than anyone plays, and a stop on one account filling the database. */
export const MAX_GAMES_PER_ACCOUNT = 10_000;

export function addGameRoutes(
  app: Hono<BlankEnv, BlankSchema, '/api'>,
  accounts: AccountStore,
  store: GameStore,
  achievements?: AchievementStore,
) {
  const signedOut = (c: Context) =>
    fail(c, 401, 'invalid_credentials', 'Log in to save games to your account.');

  /** A failure here must not fail the save: the next one awards whatever was missed. */
  async function award(userId: string, timeZone: string | undefined, gameId?: string) {
    if (!achievements) return [];
    try {
      if (timeZone && calendar(timeZone)) await achievements.remember(userId, { timeZone });
      return await awardAchievements(userId, { games: store, achievements }, { gameId });
    } catch (error) {
      logError('award_achievements', error);
      return [];
    }
  }

  async function save(c: Context, single: boolean) {
    c.header('Cache-Control', 'no-store');
    const account = await currentAccount(c, accounts);
    if (!account) return signedOut(c);
    if (!(await allowed(accounts, 'writesByAccount', account.id))) return tooMany(c);
    const body = saveGamesBodySchema.safeParse(await c.req.json().catch(() => null));
    if (!body.success || (single && body.data.games.length !== 1)) {
      return fail(c, 400, 'invalid_input', 'Send a game, or a list of at most 100.');
    }
    if (body.data.username.toLowerCase() !== account.username.toLowerCase()) {
      return fail(c, 403, 'forbidden', 'Those games belong to another account.');
    }

    const ids = body.data.games.flatMap((game) => {
      const id = (game as { puzzleId?: unknown } | null)?.puzzleId;
      return typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id) ? [id] : [];
    });
    const givens = await store.puzzleGivens([...new Set(ids)]);
    const valid: FinishedGame[] = [];
    const rejected: SaveGamesResponse['rejected'] = [];
    for (const value of body.data.games) {
      const result = validateGame(value, givens);
      if (result.ok) valid.push(result.game);
      else rejected.push({ id: result.id, reason: result.reason });
    }

    const [only] = rejected;
    if (single && only) return fail(c, 400, 'invalid_input', only.reason);
    if ((await store.count(account.id)) + valid.length > MAX_GAMES_PER_ACCOUNT) {
      return fail(c, 409, 'invalid_input', 'This account cannot hold any more games.');
    }
    await store.save(account.id, valid);
    const unlocked =
      valid.length === 0
        ? []
        : await award(account.id, body.data.timeZone, single ? valid[0]?.id : undefined);
    return c.json({
      accepted: valid.map((game) => game.id),
      rejected,
      unlocked,
    } satisfies SaveGamesResponse);
  }

  app.post('/games', sameOriginJson, batchBody, (c) => save(c, true));
  app.post('/games/import', sameOriginJson, batchBody, (c) => save(c, false));

  app.get('/stats', async (c) => {
    c.header('Cache-Control', 'no-store');
    const account = await currentAccount(c, accounts);
    if (!account) return signedOut(c);
    const query = statsQuerySchema.safeParse(c.req.query());
    const dayOf = query.success ? calendar(query.data.timeZone) : null;
    if (!dayOf) return fail(c, 400, 'invalid_query', 'timeZone: not a known time zone');
    const games = (await store.list(account.id)).map((game) => ({
      ...game,
      hintFree: game.hintsUsed === 0,
    }));
    return c.json({ stats: computeStats(games, { dayOf }), games } satisfies StatsResponse);
  });
}
