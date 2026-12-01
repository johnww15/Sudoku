import { describe, expect, it } from 'vitest';
import { app } from './app';

describe('GET /api/health', () => {
  it('reports ok and uses the shared package', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, app: 'Sudoku' });
  });

  it('returns 404 for unknown routes', async () => {
    const res = await app.request('/api/nope');
    expect(res.status).toBe(404);
  });
});
