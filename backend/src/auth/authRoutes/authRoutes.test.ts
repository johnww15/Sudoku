import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app/app';
import type { Account, AccountStore } from '../accountStore/accountStore';
import { LIMITS } from '../../app/rateLimit';

type Stored = Account & { passwordHash: string };

function memoryStore() {
  const users: Stored[] = [];
  const sessions = new Map<string, string>();
  const attempts = new Map<string, number>();
  const find = (username: string) =>
    users.find((user) => user.username.toLowerCase() === username.toLowerCase());
  const store: AccountStore = {
    createUser(username, passwordHash) {
      if (find(username)) return Promise.resolve(null);
      const user = { id: String(users.length + 1), username, passwordHash };
      users.push(user);
      return Promise.resolve(user);
    },
    findUser: (username) => Promise.resolve(find(username) ?? null),
    setPassword(userId, passwordHash) {
      for (const user of users) if (user.id === userId) user.passwordHash = passwordHash;
      return Promise.resolve();
    },
    deleteUser(userId) {
      const at = users.findIndex((user) => user.id === userId);
      if (at >= 0) users.splice(at, 1);
      for (const [hash, owner] of sessions) if (owner === userId) sessions.delete(hash);
      return Promise.resolve();
    },
    createSession({ userId, tokenHash }) {
      sessions.set(tokenHash, userId);
      return Promise.resolve();
    },
    findSession: (tokenHash) =>
      Promise.resolve(users.find((user) => user.id === sessions.get(tokenHash)) ?? null),
    deleteSession(tokenHash) {
      sessions.delete(tokenHash);
      return Promise.resolve();
    },
    deleteUserSessions(userId) {
      for (const [hash, owner] of sessions) if (owner === userId) sessions.delete(hash);
      return Promise.resolve();
    },
    countAttempt(key) {
      const count = (attempts.get(key) ?? 0) + 1;
      attempts.set(key, count);
      return Promise.resolve(count);
    },
    clearAttempts(key) {
      attempts.delete(key);
      return Promise.resolve();
    },
  };
  return { store, users, sessions };
}

const PASSWORD = 'a long unusual phrase';

function setup() {
  const memory = memoryStore();
  const app = createApp({
    checkDatabase: () => Promise.resolve({ schemaVersion: '4' }),
    puzzles: { pick: () => Promise.resolve([]), byNumber: () => Promise.resolve(null) },
    accounts: memory.store,
  });
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    app.request(`/api/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  const me = async (cookie?: string) =>
    (await app.request('/api/me', { headers: cookie ? { Cookie: cookie } : {} })).json();
  const register = (username = 'player_one', password = PASSWORD) =>
    post('register', { username, password });
  return { ...memory, app, post, me, register };
}

const cookieOf = (response: Response) => response.headers.get('set-cookie')?.split(';')[0] ?? '';
const codeOf = async (response: Response) =>
  ((await response.json()) as { error: { code: string } }).error.code;

describe('accounts', () => {
  it('registers, stays signed in, and logs out on the server', async () => {
    const { register, post, me, sessions } = setup();
    const response = await register();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ user: { username: 'player_one' } });
    expect(response.headers.get('set-cookie')).toMatch(
      /session=[\w-]{43}; Max-Age=2592000; Path=\/; HttpOnly; Secure; SameSite=Lax/,
    );
    const cookie = cookieOf(response);
    expect(await me(cookie)).toEqual({ user: { username: 'player_one' } });
    // Only a hash of the token is kept.
    expect([...sessions.keys()]).not.toContain(cookie.split('=')[1]);

    await post('logout', {}, { Cookie: cookie });
    expect(sessions.size).toBe(0);
    expect(await me(cookie)).toEqual({ user: null });
  });

  it('logs in whatever the case of the username', async () => {
    const { register, post } = setup();
    await register();
    const response = await post('login', { username: 'PLAYER_ONE', password: PASSWORD });
    expect(await response.json()).toEqual({ user: { username: 'player_one' } });
  });

  it('refuses a username that differs only by case', async () => {
    const { register } = setup();
    await register('player_one');
    const response = await register('Player_One');
    expect(response.status).toBe(409);
    expect(await codeOf(response)).toBe('username_taken');
  });

  it('answers a wrong password and an unknown user in the same words', async () => {
    const { register, post } = setup();
    await register();
    const wrong = await post('login', { username: 'player_one', password: 'not the password' });
    const unknown = await post('login', { username: 'nobody', password: 'not the password' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(await wrong.text()).toBe(await unknown.text());
  });

  it('locks a username after too many attempts, even with the right password', async () => {
    const { register, post } = setup();
    await register();
    for (let attempt = 0; attempt < LIMITS.loginByUsername.max; attempt += 1) {
      await post('login', { username: 'player_one', password: 'wrong password' });
    }
    const response = await post('login', { username: 'player_one', password: PASSWORD });
    expect(response.status).toBe(429);
    expect(await codeOf(response)).toBe('rate_limited');
  });

  it('limits how many accounts one address can create', async () => {
    const { register } = setup();
    for (let n = 0; n < LIMITS.registerByAddress.max; n += 1) await register(`user_${n}`);
    expect((await register('one_more')).status).toBe(429);
  });

  it.each([
    ['ab', PASSWORD],
    ['has space', PASSWORD],
    ['player_one', 'short'],
    ['player_one', 'x'.repeat(129)],
    ['player_one', '1234567890'],
  ])('rejects username %j with an unusable password or name', async (username, password) => {
    const { register, users } = setup();
    const response = await register(username, password);
    expect(response.status).toBe(400);
    expect(await response.text()).not.toContain(password);
    expect(users).toHaveLength(0);
  });

  it('turns away writes from other sites and non-JSON bodies', async () => {
    const { post, users } = setup();
    const body = { username: 'player_one', password: PASSWORD };
    expect((await post('register', body, { 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403);
    expect((await post('register', body, { 'Content-Type': 'text/plain' })).status).toBe(403);
    expect(users).toHaveLength(0);
  });

  it('keeps query parameters out of the log when storage fails', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { register, store } = setup();
    store.createUser = () =>
      Promise.reject(new Error('params: $argon2id$secret', { cause: new Error('disk full') }));
    expect((await register()).status).toBe(500);
    expect(logged.mock.calls.flat().join(' ')).not.toContain('argon2');
    logged.mockRestore();
  });
});

describe('changing the password and deleting the account', () => {
  const NEW_PASSWORD = 'another unusual phrase';

  async function signedIn() {
    const app = setup();
    const first = cookieOf(await app.register());
    const second = cookieOf(
      await app.post('login', { username: 'player_one', password: PASSWORD }),
    );
    const remove = (body: unknown, cookie: string) =>
      app.app.request('/api/me', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify(body),
      });
    return { ...app, first, second, remove };
  }

  it('changes the password and logs out every other session', async () => {
    const { post, me, first, second } = await signedIn();
    const body = { currentPassword: PASSWORD, newPassword: NEW_PASSWORD };

    const response = await post('password', body, { Cookie: second });

    expect(response.status).toBe(200);
    expect(await me(first)).toEqual({ user: null });
    expect(await me(second)).toEqual({ user: null });
    expect(await me(cookieOf(response))).toEqual({ user: { username: 'player_one' } });
    const old = await post('login', { username: 'player_one', password: PASSWORD });
    expect(old.status).toBe(401);
    const fresh = await post('login', { username: 'player_one', password: NEW_PASSWORD });
    expect(fresh.status).toBe(200);
  });

  it.each([
    ['a wrong current password', 'not the password', NEW_PASSWORD, 401],
    ['a short new password', PASSWORD, 'short', 400],
    ['a common new password', PASSWORD, '1234567890', 400],
  ])('refuses %s', async (_, currentPassword, newPassword, status) => {
    const { post, me, first } = await signedIn();
    const response = await post('password', { currentPassword, newPassword }, { Cookie: first });
    expect(response.status).toBe(status);
    expect(await me(first)).toEqual({ user: { username: 'player_one' } });
  });

  it('deletes the account only with the right password', async () => {
    const { remove, me, users, first, second } = await signedIn();
    expect((await remove({ password: 'not the password' }, first)).status).toBe(401);
    expect(users).toHaveLength(1);

    const response = await remove({ password: PASSWORD }, first);

    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toMatch(/session=; Max-Age=0/);
    expect(users).toHaveLength(0);
    expect(await me(second)).toEqual({ user: null });
  });

  it('asks a guest to log in, and limits guesses at the password', async () => {
    const { remove, first } = await signedIn();
    expect((await remove({ password: PASSWORD }, '')).status).toBe(401);
    for (let n = 0; n < LIMITS.passwordByAccount.max; n += 1) {
      await remove({ password: 'not the password' }, first);
    }
    expect((await remove({ password: PASSWORD }, first)).status).toBe(429);
  });
});
