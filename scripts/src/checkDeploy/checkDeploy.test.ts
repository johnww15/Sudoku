import { describe, expect, it } from 'vitest';
import { checkDeploy } from './checkDeploy';

const puzzle = {
  id: 'a',
  difficulty: 'easy',
  number: 1,
  givens: '0'.repeat(81),
  solution: '1'.repeat(81),
};

interface Site {
  schemaVersion?: string | null;
  healthStatus?: number;
  puzzles?: unknown[];
  headers?: Record<string, string>;
}

const HEADERS = {
  'content-security-policy': "default-src 'self'",
  'strict-transport-security': 'max-age=1',
  'x-content-type-options': 'nosniff',
};

function fakeSite({
  schemaVersion = '3',
  healthStatus = 200,
  puzzles = [puzzle],
  headers = HEADERS,
}: Site = {}) {
  return (input: Parameters<typeof fetch>[0]) => {
    if ((input as URL).pathname === '/') return Promise.resolve(new Response('', { headers }));
    const health = (input as URL).href.endsWith('/api/health');
    const body = health
      ? { ok: healthStatus === 200, app: 'Sudoku', db: 'ok', schemaVersion }
      : { puzzles };
    return Promise.resolve(Response.json(body, { status: health ? healthStatus : 200 }));
  };
}

const check = (fetch: typeof globalThis.fetch) =>
  checkDeploy({ url: 'https://example.test', expectedSchemaVersion: 3, fetch });

describe('checkDeploy', () => {
  it('passes a healthy, migrated site', async () => {
    expect(await check(fakeSite())).toEqual([]);
  });

  it('passes when the database is ahead of the code, as after a rollback', async () => {
    expect(await check(fakeSite({ schemaVersion: '4' }))).toEqual([]);
  });

  it('fails when the page has lost a security header', async () => {
    const rest = Object.fromEntries(
      Object.entries(HEADERS).filter(([name]) => name !== 'content-security-policy'),
    );
    expect(await check(fakeSite({ headers: rest }))).toEqual([
      'The page is served without content-security-policy.',
    ]);
  });

  it('fails when a migration has not been applied', async () => {
    expect(await check(fakeSite({ schemaVersion: '2' }))).toEqual([
      'The database has 2 migrations applied; this code needs 3.',
    ]);
    expect(await check(fakeSite({ schemaVersion: null }))).toHaveLength(1);
  });

  it('fails on an unhealthy API', async () => {
    expect(await check(fakeSite({ healthStatus: 503 }))).toEqual([
      '/api/health is unhealthy (status 503).',
    ]);
  });

  it('fails when a difficulty has no puzzles', async () => {
    expect(await check(fakeSite({ puzzles: [] }))).toHaveLength(4);
  });

  it('fails when the site cannot be reached', async () => {
    const problems = await check(() => Promise.reject(new Error('offline')));
    expect(problems).toEqual(['Could not reach https://example.test: offline']);
  });
});
