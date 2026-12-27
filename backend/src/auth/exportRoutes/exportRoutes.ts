import { computeStats } from '@sudoku/shared';
import type { Hono } from 'hono';
import type { BlankEnv, BlankSchema } from 'hono/types';
import type { AchievementStore } from '../../achievements/achievementStore/achievementStore';
import { fail } from '../../app/fail';
import { allowed, tooMany } from '../../app/rateLimit';
import type { GameStore } from '../../games/gameStore/gameStore';
import type { PreferenceStore } from '../../preferences/preferenceStore/preferenceStore';
import type { AccountStore } from '../accountStore/accountStore';
import { currentAccount } from '../currentAccount';

interface ExportStores {
  accounts: AccountStore;
  games: GameStore;
  achievements: AchievementStore;
  preferences: PreferenceStore;
}

/**
 * Everything held about the signed-in player, as a file. The password hash and sessions are left
 * out: they are of no use to the player and are what an attacker would want.
 */
export function addExportRoutes(
  app: Hono<BlankEnv, BlankSchema, '/api'>,
  { accounts, games, achievements, preferences }: ExportStores,
) {
  app.get('/me/export', async (c) => {
    c.header('Cache-Control', 'no-store');
    const account = await currentAccount(c, accounts);
    if (!account) return fail(c, 401, 'invalid_credentials', 'Log in first.');
    if (!(await allowed(accounts, 'writesByAccount', account.id))) return tooMany(c);
    const [played, unlocked, profile, chosen] = await Promise.all([
      games.list(account.id),
      achievements.list(account.id),
      achievements.profile(account.id),
      preferences.get(account.id),
    ]);
    c.header('Content-Disposition', 'attachment; filename="sudoku-data.json"');
    return c.json({
      username: account.username,
      exportedAt: new Date().toISOString(),
      timeZone: profile.timeZone,
      themesTried: profile.themesTried,
      preferences: chosen,
      achievements: unlocked,
      stats: computeStats(played),
      games: played,
    });
  });
}
