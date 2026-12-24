import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app';
import type { PuzzleStore } from '../routes/puzzles/puzzles';

const noPuzzles: PuzzleStore = {
  pick: () => Promise.resolve([]),
  byNumber: () => Promise.resolve(null),
};

describe('GET /api/health', () => {
  it('reports ok with the schema version when the database answers', async () => {
    const app = createApp({
      checkDatabase: () => Promise.resolve({ schemaVersion: '1' }),
      puzzles: noPuzzles,
    });
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, app: 'Sudoku', db: 'ok', schemaVersion: '1' });
  });

  it('reports a null schema version before migrations have run', async () => {
    const app = createApp({
      checkDatabase: () => Promise.resolve({ schemaVersion: null }),
      puzzles: noPuzzles,
    });
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, db: 'ok', schemaVersion: null });
  });

  it('returns 503 without leaking the error when the database is unreachable', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = createApp({
      checkDatabase: () => Promise.reject(new Error('connect ECONNREFUSED secret-host')),
      puzzles: noPuzzles,
    });
    const res = await app.request('/api/health');
    expect(res.status).toBe(503);
    const body = await res.text();
    expect(JSON.parse(body)).toEqual({ ok: false, app: 'Sudoku', db: 'error' });
    expect(body).not.toContain('secret-host');
    log.mockRestore();
  });

  it('returns 404 for unknown routes', async () => {
    const app = createApp({
      checkDatabase: () => Promise.resolve({ schemaVersion: null }),
      puzzles: noPuzzles,
    });
    const res = await app.request('/api/nope');
    expect(res.status).toBe(404);
  });
});
