import { putPreferencesBodySchema } from '@sudoku/shared/api';
import type { PreferencesResponse } from '@sudoku/shared/api';
import type { Context, Hono } from 'hono';
import type { BlankEnv, BlankSchema } from 'hono/types';
import { fail } from '../../app/fail';
import { sameOriginJson, smallBody } from '../../app/guards';
import { allowed, tooMany } from '../../app/rateLimit';
import type { AccountStore } from '../../auth/accountStore/accountStore';
import { currentAccount } from '../../auth/currentAccount';
import type { PreferenceStore } from '../preferenceStore/preferenceStore';

export function addPreferenceRoutes(
  app: Hono<BlankEnv, BlankSchema, '/api'>,
  accounts: AccountStore,
  preferences: PreferenceStore,
) {
  const signedOut = (c: Context) =>
    fail(c, 401, 'invalid_credentials', 'Log in to keep settings on your account.');

  app.get('/preferences', async (c) => {
    c.header('Cache-Control', 'no-store');
    const account = await currentAccount(c, accounts);
    if (!account) return signedOut(c);
    const stored = await preferences.get(account.id);
    return c.json({ preferences: stored } satisfies PreferencesResponse);
  });

  app.put('/preferences', sameOriginJson, smallBody, async (c) => {
    c.header('Cache-Control', 'no-store');
    const account = await currentAccount(c, accounts);
    if (!account) return signedOut(c);
    if (!(await allowed(accounts, 'writesByAccount', account.id))) return tooMany(c);
    const body = putPreferencesBodySchema.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return fail(c, 400, 'invalid_input', 'Those settings cannot be read.');
    const { username, settings, updatedAt } = body.data;
    if (username.toLowerCase() !== account.username.toLowerCase()) {
      return fail(c, 403, 'forbidden', 'Those settings belong to another account.');
    }
    // A device with its clock ahead must not make its choice unbeatable.
    const winner = await preferences.put(account.id, {
      settings,
      updatedAt: Math.min(updatedAt, Date.now()),
    });
    return c.json({ preferences: winner } satisfies PreferencesResponse);
  });
}
