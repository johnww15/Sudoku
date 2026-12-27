import { randomBytes } from 'node:crypto';
import {
  changePasswordBodySchema,
  deleteAccountBodySchema,
  loginBodySchema,
  registerBodySchema,
} from '@sudoku/shared/api';
import type { MeResponse } from '@sudoku/shared/api';
import type { Context, Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { BlankEnv, BlankSchema } from 'hono/types';
import { fail } from '../../app/fail';
import { address, allowed, tooMany } from '../../app/rateLimit';
import { sameOriginJson, smallBody } from '../../app/guards';
import { currentAccount, SESSION_COOKIE, sha256 } from '../currentAccount';
import type { Account, AccountStore } from '../accountStore/accountStore';
import { hashPassword, isCommonPassword, verifyPassword } from '../password/password';

const SESSION_SECONDS = 30 * 24 * 60 * 60;
export function addAuthRoutes(app: Hono<BlankEnv, BlankSchema, '/api'>, store: AccountStore) {
  async function startSession(c: Context, account: Account) {
    // The session this browser held before is ended, not left to run out.
    const previous = getCookie(c, SESSION_COOKIE);
    if (previous) await store.deleteSession(sha256(previous));
    const token = randomBytes(32).toString('base64url');
    await store.createSession({
      userId: account.id,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + SESSION_SECONDS * 1000),
      userAgent: c.req.header('user-agent')?.slice(0, 200) ?? null,
    });
    setCookie(c, SESSION_COOKIE, token, {
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
      path: '/',
      maxAge: SESSION_SECONDS,
    });
    return c.json({ user: { username: account.username } } satisfies MeResponse);
  }

  const readJson = (c: Context): Promise<unknown> => c.req.json().catch(() => null);

  app.post('/auth/register', sameOriginJson, smallBody, async (c) => {
    c.header('Cache-Control', 'no-store');
    const parsed = registerBodySchema.safeParse(await readJson(c));
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? 'Check the username and password.';
      return fail(c, 400, 'invalid_input', message);
    }
    const { username, password } = parsed.data;
    if (isCommonPassword(password)) {
      return fail(c, 400, 'invalid_input', 'That password is too common. Choose another.');
    }
    if (
      !(await allowed(store, 'registerByAddress', address(c))) ||
      !(await allowed(store, 'registerByUsername', username.toLowerCase()))
    ) {
      return tooMany(c);
    }
    const account = await store.createUser(username, await hashPassword(password));
    if (!account) return fail(c, 409, 'username_taken', 'That username is taken.');
    return startSession(c, account);
  });

  app.post('/auth/login', sameOriginJson, smallBody, async (c) => {
    c.header('Cache-Control', 'no-store');
    const wrong = () => fail(c, 401, 'invalid_credentials', 'Wrong username or password.');
    const parsed = loginBodySchema.safeParse(await readJson(c));
    if (!parsed.success) {
      return fail(c, 400, 'invalid_input', 'Enter your username and password.');
    }
    const { username, password } = parsed.data;
    const name = username.toLowerCase();
    // The address is checked first, so one caller cannot use up many accounts' attempts.
    if (
      !(await allowed(store, 'loginByAddress', address(c))) ||
      !(await allowed(store, 'loginByUsername', name))
    ) {
      return tooMany(c);
    }
    const user = await store.findUser(username);
    const matches = await verifyPassword(password, user?.passwordHash ?? null);
    if (!user || !matches) return wrong();
    await store.clearAttempts(`loginByUsername:${sha256(name)}`);
    return startSession(c, user);
  });

  app.post('/auth/logout', sameOriginJson, async (c) => {
    c.header('Cache-Control', 'no-store');
    const token = getCookie(c, SESSION_COOKIE);
    if (token) await store.deleteSession(sha256(token));
    deleteCookie(c, SESSION_COOKIE, { path: '/', secure: true });
    return c.json({ user: null } satisfies MeResponse);
  });

  app.post('/auth/logout-all', sameOriginJson, smallBody, async (c) => {
    c.header('Cache-Control', 'no-store');
    const account = await currentAccount(c, store);
    if (account) await store.deleteUserSessions(account.id);
    deleteCookie(c, SESSION_COOKIE, { path: '/', secure: true });
    return c.json({ user: null } satisfies MeResponse);
  });

  /** The signed-in account whose password this is, or the answer that says why not. */
  async function confirmed(c: Context, password: string) {
    const account = await currentAccount(c, store);
    if (!account) return { refusal: fail(c, 401, 'invalid_credentials', 'Log in first.') };
    // Counted before checking, so a stolen session cannot be used to guess the password.
    if (!(await allowed(store, 'passwordByAccount', account.id))) return { refusal: tooMany(c) };
    const user = await store.findUser(account.username);
    if (!(await verifyPassword(password, user?.passwordHash ?? null))) {
      return { refusal: fail(c, 401, 'invalid_credentials', 'Wrong password.') };
    }
    return { account };
  }

  app.post('/auth/password', sameOriginJson, smallBody, async (c) => {
    c.header('Cache-Control', 'no-store');
    const parsed = changePasswordBodySchema.safeParse(await readJson(c));
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? 'Check the passwords.';
      return fail(c, 400, 'invalid_input', message);
    }
    const { currentPassword, newPassword } = parsed.data;
    if (isCommonPassword(newPassword)) {
      return fail(c, 400, 'invalid_input', 'That password is too common. Choose another.');
    }
    const { account, refusal } = await confirmed(c, currentPassword);
    if (!account) return refusal;
    await store.setPassword(account.id, await hashPassword(newPassword));
    // Every other device is logged out; this one gets a new session.
    await store.deleteUserSessions(account.id);
    return startSession(c, account);
  });

  app.delete('/me', sameOriginJson, smallBody, async (c) => {
    c.header('Cache-Control', 'no-store');
    const parsed = deleteAccountBodySchema.safeParse(await readJson(c));
    if (!parsed.success) return fail(c, 400, 'invalid_input', 'Enter your password.');
    const { account, refusal } = await confirmed(c, parsed.data.password);
    if (!account) return refusal;
    await store.deleteUser(account.id);
    deleteCookie(c, SESSION_COOKIE, { path: '/', secure: true });
    return c.json({ user: null } satisfies MeResponse);
  });

  app.get('/me', async (c) => {
    c.header('Cache-Control', 'no-store');
    const account = await currentAccount(c, store);
    return c.json({
      user: account ? { username: account.username } : null,
    } satisfies MeResponse);
  });
}
