import { errorResponseSchema, puzzlesResponseSchema } from '@sudoku/shared/api';
import type { PuzzleDto } from '@sudoku/shared/api';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app/app';
import type { PuzzleStore } from './puzzles';

const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';

const puzzle = (
  id: string,
  number: number,
  difficulty: PuzzleDto['difficulty'] = 'hard',
): PuzzleDto => ({
  id,
  difficulty,
  number,
  givens: '0'.repeat(81),
  solution: '1'.repeat(81),
});

function appWith(store: Partial<PuzzleStore>) {
  const full: PuzzleStore = {
    pick: () => Promise.resolve([]),
    byNumber: () => Promise.resolve(null),
    ...store,
  };
  return createApp({ checkDatabase: () => Promise.resolve({ schemaVersion: '1' }), puzzles: full });
}

describe('GET /api/puzzles', () => {
  it('returns one puzzle by default and asks the store for the right difficulty', async () => {
    const pick = vi.fn().mockResolvedValue([puzzle(ID_A, 7)]);
    const res = await appWith({ pick }).request('/api/puzzles?difficulty=hard');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ puzzles: [puzzle(ID_A, 7)] });
    expect(pick).toHaveBeenCalledWith({ difficulty: 'hard', count: 1, exclude: [] });
  });

  it('answers in the shape the client checks for', async () => {
    const pick = () => Promise.resolve([puzzle(ID_A, 7)]);
    const res = await appWith({ pick }).request('/api/puzzles?difficulty=hard');
    expect(puzzlesResponseSchema.parse(await res.json()).puzzles).toEqual([puzzle(ID_A, 7)]);
  });

  it('passes count and the exclude list through', async () => {
    const pick = vi.fn().mockResolvedValue([]);
    await appWith({ pick }).request(`/api/puzzles?difficulty=easy&count=3&exclude=${ID_A},${ID_B}`);
    expect(pick).toHaveBeenCalledWith({ difficulty: 'easy', count: 3, exclude: [ID_A, ID_B] });
  });

  it('is never cached, because each answer is random', async () => {
    const res = await appWith({ pick: () => Promise.resolve([]) }).request(
      '/api/puzzles?difficulty=easy',
    );
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('fetches a specific puzzle by number', async () => {
    const byNumber = vi.fn().mockResolvedValue(puzzle(ID_A, 137));
    const res = await appWith({ byNumber }).request('/api/puzzles?difficulty=hard&number=137');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ puzzles: [puzzle(ID_A, 137)] });
    expect(byNumber).toHaveBeenCalledWith('hard', 137);
  });

  it('returns 404 when that number does not exist', async () => {
    const res = await appWith({}).request('/api/puzzles?difficulty=hard&number=99999');
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: 'not_found' } });
  });

  it.each([
    ['missing difficulty', '/api/puzzles'],
    ['unknown difficulty', '/api/puzzles?difficulty=impossible'],
    ['count of zero', '/api/puzzles?difficulty=easy&count=0'],
    ['count above the maximum', '/api/puzzles?difficulty=easy&count=11'],
    ['count that is not a number', '/api/puzzles?difficulty=easy&count=abc'],
    ['fractional count', '/api/puzzles?difficulty=easy&count=1.5'],
    ['exclude that is not an id', '/api/puzzles?difficulty=easy&exclude=not-a-uuid'],
    [
      'too many excluded ids',
      `/api/puzzles?difficulty=easy&exclude=${Array(201).fill(ID_A).join(',')}`,
    ],
    ['number of zero', '/api/puzzles?difficulty=easy&number=0'],
    ['number with count', '/api/puzzles?difficulty=easy&number=3&count=2'],
    ['number with exclude', `/api/puzzles?difficulty=easy&number=3&exclude=${ID_A}`],
  ])('rejects %s with 400', async (_name, url) => {
    const pick = vi.fn();
    const res = await appWith({ pick }).request(url);
    expect(res.status).toBe(400);
    const { error } = errorResponseSchema.parse(await res.json());
    expect(error.code).toBe('invalid_query');
    expect(error.message).not.toBe('');
    expect(pick).not.toHaveBeenCalled();
  });

  it('returns 503 without leaking the error when the database fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = await appWith({
      pick: () => Promise.reject(new Error('connect ECONNREFUSED secret-host')),
    }).request('/api/puzzles?difficulty=easy');
    expect(res.status).toBe(503);
    const body = await res.text();
    expect(errorResponseSchema.parse(JSON.parse(body)).error.code).toBe('unavailable');
    expect(body).not.toContain('secret-host');
    log.mockRestore();
  });
});
