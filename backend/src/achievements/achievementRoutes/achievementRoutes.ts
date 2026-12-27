import { ACHIEVEMENTS, THEME_IDS } from '@sudoku/shared';
import { syncAchievementsBodySchema } from '@sudoku/shared/api';
import type { AchievementsResponse } from '@sudoku/shared/api';
import type { Context, Hono } from 'hono';
import type { BlankEnv, BlankSchema } from 'hono/types';
import { fail } from '../../app/fail';
import { batchBody, sameOriginJson } from '../../app/guards';
import { allowed, tooMany } from '../../app/rateLimit';
import type { AccountStore } from '../../auth/accountStore/accountStore';
import { currentAccount } from '../../auth/currentAccount';
import type { GameStore } from '../../games/gameStore/gameStore';
import type { AchievementStore, StoredUnlock } from '../achievementStore/achievementStore';
import { accountMetrics, awardAchievements } from '../award/award';
import { calendar } from '../calendar';

export function addAchievementRoutes(
  app: Hono<BlankEnv, BlankSchema, '/api'>,
  accounts: AccountStore,
  games: GameStore,
  achievements: AchievementStore,
) {
  const stores = { games, achievements };
  const signedOut = (c: Context) =>
    fail(c, 401, 'invalid_credentials', 'Log in to keep achievements on your account.');

  async function state(userId: string, unlocked: StoredUnlock[]): Promise<AchievementsResponse> {
    const [unlocks, metrics] = await Promise.all([
      achievements.list(userId),
      accountMetrics(userId, stores),
    ]);
    const progress = Object.fromEntries(
      ACHIEVEMENTS.map((entry) => [entry.code, Math.min(entry.current(metrics), entry.target)]),
    );
    return { unlocks, progress, unlocked };
  }

  app.get('/achievements', async (c) => {
    c.header('Cache-Control', 'no-store');
    const account = await currentAccount(c, accounts);
    if (!account) return signedOut(c);
    return c.json(await state(account.id, []));
  });

  app.post('/achievements', sameOriginJson, batchBody, async (c) => {
    c.header('Cache-Control', 'no-store');
    const account = await currentAccount(c, accounts);
    if (!account) return signedOut(c);
    if (!(await allowed(accounts, 'writesByAccount', account.id))) return tooMany(c);
    const body = syncAchievementsBodySchema.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return fail(c, 400, 'invalid_input', 'Those achievements cannot be read.');
    const { username, timeZone, themesTried, unlocks } = body.data;
    if (username.toLowerCase() !== account.username.toLowerCase()) {
      return fail(c, 403, 'forbidden', 'Those achievements belong to another account.');
    }

    const known = new Set<string>(THEME_IDS);
    await achievements.remember(account.id, {
      themes: themesTried.filter((theme) => known.has(theme)),
      ...(calendar(timeZone) ? { timeZone } : {}),
    });
    const unlocked = await awardAchievements(account.id, stores);
    // The device may have unlocked something before the account did. It can only say when, about
    // an achievement the server itself has found earned.
    const held = new Map(
      (await achievements.list(account.id)).map((entry) => [entry.code, entry.unlockedAt]),
    );
    for (const { code, unlockedAt } of unlocks) {
      if (unlockedAt < (held.get(code) ?? 0)) {
        await achievements.bringForward(account.id, code, unlockedAt);
      }
    }
    return c.json(await state(account.id, unlocked));
  });
}
