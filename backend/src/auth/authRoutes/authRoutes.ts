import { createHash, randomBytes } from 'node:crypto';
import { loginBodySchema, registerBodySchema } from '@sudoku/shared/api';
import type { MeResponse } from '@sudoku/shared/api';
import type { Context, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import type { BlankEnv, BlankSchema } from 'hono/types';
import { fail } from '../../app/fail';
import type { Account, AccountStore } from '../accountStore/accountStore';
import { hashPassword, isCommonPassword, verifyPassword } from '../password/password';

export const SESSION_COOKIE = 'session';
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const MINUTE = 60 * 1000;

/** How many attempts each key may make within its window. */
export const LIMITS = {
  loginByUsername: { max: 5, windowMs: 15 * MINUTE },
  loginByAddress: { max: 20, windowMs: 15 * MINUTE },
  registerByAddress: { max: 5, windowMs: 60 * MINUTE },
  registerByUsername: { max: 5, windowMs: 60 * MINUTE },
} as const;

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

/** Vercel sets these itself, so a caller cannot choose them there. */
function address(c: Context): string {
  return (
    c.req.header('x-real-ip') ?? c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  );
}

/**
 * The cookie is `SameSite=Lax`, and this also turns away writes from other sites: browsers say
 * where a request comes from, and only a JSON body (which needs a preflight) is accepted.
 */
const sameOriginJson = createMiddleware(async (c, next) => {
  const site = c.req.header('sec-fetch-site');
  const json = c.req.header('content-type')?.startsWith('application/json') === true;
  if (!json || (site !== undefined && site !== 'same-origin' && site !== 'none')) {
    return fail(c, 403, 'forbidden', 'This request is not allowed.');
  }
  await next();
});

const smallBody = bodyLimit({
  maxSize: 2048,
  onError: (c) => fail(c, 413, 'invalid_input', 'That request is too large.'),
});

export function addAuthRoutes(app: Hono<BlankEnv, BlankSchema, '/api'>, store: AccountStore) {
  async function allowed(name: keyof typeof LIMITS, subject: string): Promise<boolean> {
    const { max, windowMs } = LIMITS[name];
    // Hashed so the table holds no addresses or usernames.
    return (await store.countAttempt(`${name}:${sha256(subject)}`, windowMs)) <= max;
  }

  const tooMany = (c: Context) =>
    fail(c, 429, 'rate_limited', 'Too many attempts. Wait a few minutes, then try again.');

  async function startSession(c: Context, account: Account) {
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
      !(await allowed('registerByAddress', address(c))) ||
      !(await allowed('registerByUsername', username.toLowerCase()))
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
    if (!parsed.success) return wrong();
    const { username, password } = parsed.data;
    const name = username.toLowerCase();
    // The address is checked first, so one caller cannot use up many accounts' attempts.
    if (
      !(await allowed('loginByAddress', address(c))) ||
      !(await allowed('loginByUsername', name))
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

  app.get('/me', async (c) => {
    c.header('Cache-Control', 'no-store');
    const token = getCookie(c, SESSION_COOKIE);
    const account = token ? await store.findSession(sha256(token)) : null;
    return c.json({
      user: account ? { username: account.username } : null,
    } satisfies MeResponse);
  });
}
