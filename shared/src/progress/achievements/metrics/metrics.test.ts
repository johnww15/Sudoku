import { describe, expect, it } from 'vitest';
import { BASE, game, OPTIONS } from '../../../testing/achievement-games';
import { computeMetrics } from './metrics';

describe('metrics', () => {
  it('splits wins by difficulty and tracks the fastest hint-free time', () => {
    const metrics = computeMetrics(
      {
        games: [
          game({ difficulty: 'hard', hintsUsed: 0, elapsedMs: 500_000 }),
          game({ difficulty: 'hard', hintsUsed: 0, elapsedMs: 300_000 }),
          game({ difficulty: 'hard', hintsUsed: 3, elapsedMs: 100_000 }),
        ],
      },
      OPTIONS,
    );
    expect(metrics.winsByDifficulty.hard).toBe(3);
    expect(metrics.winsByDifficulty.easy).toBe(0);
    expect(metrics.bestHintFreeMs.hard).toBe(300_000);
    expect(metrics.bestHintFreeMs.easy).toBeNull();
  });

  it('does not depend on the order games arrive in', () => {
    const games = [
      game({ hintsUsed: 0, endedAt: BASE }),
      game({ hintsUsed: 0, endedAt: BASE + 1000 }),
      game({ hintsUsed: 1, endedAt: BASE + 2000 }),
      game({ hintsUsed: 0, endedAt: BASE + 3000 }),
    ];
    expect(computeMetrics({ games: [...games].reverse() }, OPTIONS)).toEqual(
      computeMetrics({ games }, OPTIONS),
    );
  });
});
