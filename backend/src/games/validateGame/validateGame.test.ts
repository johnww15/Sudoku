import { describe, expect, it } from 'vitest';
import { validateGame } from './validateGame';

const puzzleId = '3f1c2b9a-6d1e-4f7a-9c2d-1b2a3c4d5e6f';
// 40 cells to fill.
const givens = new Map([[puzzleId, '0'.repeat(40) + '1'.repeat(41)]]);
const now = 1_800_000_000_000;
const game = {
  id: 'g1',
  puzzleId,
  difficulty: 'easy',
  number: 1,
  status: 'completed',
  elapsedMs: 120_000,
  mistakes: 0,
  hintsUsed: 0,
  endedAt: now - 1000,
};

const check = (patch: Record<string, unknown>) => validateGame({ ...game, ...patch }, givens, now);

describe('validateGame', () => {
  it('accepts an ordinary game', () => {
    expect(check({})).toMatchObject({ ok: true });
  });

  it.each([
    [{ hintsUsed: 9 }, 'A game has at most three hints.'],
    [{ elapsedMs: 1000 }, 'The time is not believable.'],
    [{ elapsedMs: 1e12 }, 'The time is not believable.'],
    [{ status: 'paused' }, 'Unknown result.'],
    [{ puzzleId: '00000000-0000-4000-8000-000000000000' }, 'Unknown puzzle.'],
    [{ endedAt: now + 3 * 86_400_000 }, 'The game ends in the future.'],
  ])('rejects %j and says why', (patch, reason) => {
    expect(check(patch)).toEqual({ ok: false, id: 'g1', reason });
  });

  it('does not expect a minimum time of a game that was given up', () => {
    expect(check({ status: 'abandoned', elapsedMs: 0 })).toMatchObject({ ok: true });
  });
});
