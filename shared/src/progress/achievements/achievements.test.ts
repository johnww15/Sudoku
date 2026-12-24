import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, computeMetrics, evaluate, isEarned } from './achievements';
import type { AchievementDefinition } from './achievements';
import type { Difficulty } from '../../engine/human-solver';
import type { StatsGame } from '../stats/stats';
import { THEME_IDS } from '../../theme/theme';

const DAY = 86_400_000;
// Midday UTC on a fixed date; day numbers come from the local calendar, so tests pass dayOf.
const BASE = Date.UTC(2026, 0, 1, 12);
const dayOf = (ms: number) => Math.floor(ms / DAY);
const OPTIONS = { now: BASE + 400 * DAY, dayOf };

let counter = 0;
function game(overrides: Partial<StatsGame> = {}): StatsGame {
  counter++;
  return {
    id: `g${counter}`,
    difficulty: 'easy',
    status: 'completed',
    elapsedMs: 600_000,
    mistakes: 1,
    hintsUsed: 1,
    endedAt: BASE + counter * 60_000,
    ...overrides,
  };
}

const many = (count: number, overrides: Partial<StatsGame> = {}) =>
  Array.from({ length: count }, () => game(overrides));

function earned(code: string, games: StatsGame[], themesTried: string[] = []): boolean {
  const definition = ACHIEVEMENTS.find((entry) => entry.code === code);
  if (!definition) throw new Error(`no achievement ${code}`);
  return isEarned(definition, computeMetrics({ games, themesTried }, OPTIONS));
}

describe('catalogue', () => {
  it('has unique codes and sensible targets', () => {
    const codes = ACHIEVEMENTS.map((entry) => entry.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.length).toBeGreaterThanOrEqual(20);
    for (const entry of ACHIEVEMENTS) {
      expect(entry.target).toBeGreaterThan(0);
      expect(entry.on.length).toBeGreaterThan(0);
    }
  });

  it('flags exactly the secret group as secret', () => {
    for (const entry of ACHIEVEMENTS) {
      expect(entry.secret === true).toBe(entry.group === 'secret');
    }
  });

  it('is not earned by an empty history', () => {
    const metrics = computeMetrics({ games: [] }, OPTIONS);
    expect(ACHIEVEMENTS.filter((entry) => isEarned(entry, metrics))).toEqual([]);
  });
});

// Each threshold achievement: just below, exactly at and above its target.
const COUNTS: [string, number, Partial<StatsGame>][] = [
  ['first-win', 1, {}],
  ['ten-wins', 10, {}],
  ['fifty-wins', 50, {}],
  ['hundred-wins', 100, {}],
  ['first-medium', 1, { difficulty: 'medium' }],
  ['first-hard', 1, { difficulty: 'hard' }],
  ['first-insane', 1, { difficulty: 'insane' }],
  ['hint-free-win', 1, { hintsUsed: 0 }],
  ['hint-free-hard', 1, { hintsUsed: 0, difficulty: 'hard' }],
  ['hint-free-insane', 1, { hintsUsed: 0, difficulty: 'insane' }],
  ['hint-free-run', 5, { hintsUsed: 0 }],
  ['flawless', 1, { mistakes: 0 }],
  ['ten-flawless', 10, { mistakes: 0 }],
  ['perfectionist', 10, { mistakes: 0, hintsUsed: 0 }],
  ['insane-regular', 5, { hintsUsed: 0, difficulty: 'insane' }],
];

describe.each(COUNTS)('%s', (code, target, overrides) => {
  it('is not earned just below its target', () => {
    expect(earned(code, many(target - 1, overrides))).toBe(false);
  });
  it('is earned exactly at its target', () => {
    expect(earned(code, many(target, overrides))).toBe(true);
  });
  it('stays earned above its target', () => {
    expect(earned(code, many(target + 1, overrides))).toBe(true);
  });
  it('is not earned by games that were not won', () => {
    expect(earned(code, many(target, { ...overrides, status: 'abandoned' }))).toBe(false);
    expect(earned(code, many(target, { ...overrides, status: 'failed' }))).toBe(false);
  });
});

describe('speed achievements', () => {
  const CASES: [string, Difficulty, number][] = [
    ['quick-easy', 'easy', 3],
    ['quick-medium', 'medium', 6],
    ['quick-hard', 'hard', 10],
  ];
  describe.each(CASES)('%s', (code, difficulty, minutes) => {
    const limit = minutes * 60_000;
    const win = (elapsedMs: number, extra: Partial<StatsGame> = {}) =>
      game({ difficulty, hintsUsed: 0, elapsedMs, ...extra });
    it('needs a hint-free time within the limit', () => {
      expect(earned(code, [win(limit + 1)])).toBe(false);
      expect(earned(code, [win(limit)])).toBe(true);
      expect(earned(code, [win(limit - 1)])).toBe(true);
    });
    it('ignores a fast win that used a hint', () => {
      expect(earned(code, [win(limit - 1, { hintsUsed: 1 })])).toBe(false);
    });
    it('ignores a fast win at another difficulty', () => {
      const other: Difficulty = difficulty === 'easy' ? 'medium' : 'easy';
      expect(earned(code, [win(limit - 1, { difficulty: other })])).toBe(false);
    });
    it('ignores a fast game that was abandoned', () => {
      expect(earned(code, [win(limit - 1, { status: 'abandoned' })])).toBe(false);
    });
  });
});

describe('hint-free run', () => {
  it('is broken by a hinted win', () => {
    const games = [
      ...many(3, { hintsUsed: 0 }),
      game({ hintsUsed: 2 }),
      ...many(4, { hintsUsed: 0 }),
    ];
    expect(earned('hint-free-run', games)).toBe(false);
  });
  it('is not broken by a failed or abandoned game', () => {
    const games = [
      ...many(3, { hintsUsed: 0 }),
      game({ status: 'failed', hintsUsed: 0 }),
      game({ status: 'abandoned' }),
      ...many(2, { hintsUsed: 0 }),
    ];
    expect(earned('hint-free-run', games)).toBe(true);
  });
  it('counts the longest run, not the latest', () => {
    const games = [...many(5, { hintsUsed: 0 }), game({ hintsUsed: 1 })];
    expect(earned('hint-free-run', games)).toBe(true);
  });
});

describe('play-day streaks', () => {
  const onDays = (count: number, gap = 1) =>
    Array.from({ length: count }, (_, i) => game({ endedAt: BASE + i * gap * DAY }));
  const CASES: [string, number][] = [
    ['streak-3', 3],
    ['streak-7', 7],
    ['streak-30', 30],
  ];
  describe.each(CASES)('%s', (code, days) => {
    it('needs the full run of consecutive days', () => {
      expect(earned(code, onDays(days - 1))).toBe(false);
      expect(earned(code, onDays(days))).toBe(true);
      expect(earned(code, onDays(days + 1))).toBe(true);
    });
    it('is not earned with gaps between the days', () => {
      expect(earned(code, onDays(days, 2))).toBe(false);
    });
  });
  it('counts abandoned and failed games as play', () => {
    const games = [0, 1, 2].map((i) =>
      game({ status: i === 1 ? 'abandoned' : 'failed', endedAt: BASE + i * DAY }),
    );
    expect(earned('streak-3', games)).toBe(true);
  });
  it('keeps a streak once earned even after it lapses', () => {
    expect(earned('streak-3', onDays(3))).toBe(true);
  });
});

describe('themes and unfinished games', () => {
  it('needs every theme', () => {
    const all = [...THEME_IDS];
    expect(earned('all-themes', [], all.slice(0, -1))).toBe(false);
    expect(earned('all-themes', [], all)).toBe(true);
  });
  it('counts a theme once and ignores unknown ones', () => {
    const repeated = [...THEME_IDS.slice(0, -1), ...THEME_IDS.slice(0, -1), 'neon', 'system'];
    expect(earned('all-themes', [], repeated)).toBe(false);
  });
  it('counts abandoned games for fresh-start', () => {
    expect(earned('fresh-start', many(4, { status: 'abandoned' }))).toBe(false);
    expect(earned('fresh-start', many(5, { status: 'abandoned' }))).toBe(true);
    expect(earned('fresh-start', many(5, { status: 'failed' }))).toBe(false);
  });
  it('counts every game played for the dedicated achievement', () => {
    const mixed = [
      ...many(10, { status: 'completed' }),
      ...many(10, { status: 'failed' }),
      ...many(4, { status: 'abandoned' }),
    ];
    expect(earned('twenty-five-played', mixed)).toBe(false);
    expect(earned('twenty-five-played', [...mixed, game()])).toBe(true);
  });
});

describe('evaluate', () => {
  const games = [game({ hintsUsed: 0, mistakes: 0 })];
  const metrics = computeMetrics({ games }, OPTIONS);

  it('returns what the event just earned', () => {
    const codes = evaluate(ACHIEVEMENTS, metrics, new Set(), { type: 'game_completed' }).map(
      (entry) => entry.code,
    );
    expect(codes).toEqual(expect.arrayContaining(['first-win', 'hint-free-win', 'flawless']));
  });

  it('never awards the same achievement twice', () => {
    const first = evaluate(ACHIEVEMENTS, metrics, new Set(), { type: 'game_completed' });
    const unlocked = new Set(first.map((entry) => entry.code));
    expect(evaluate(ACHIEVEMENTS, metrics, unlocked, { type: 'game_completed' })).toEqual([]);
    expect(evaluate(ACHIEVEMENTS, metrics, unlocked)).toEqual([]);
  });

  it('gives the same answer however many times it is re-run', () => {
    const run = () => evaluate(ACHIEVEMENTS, metrics, new Set()).map((entry) => entry.code);
    expect(run()).toEqual(run());
  });

  it('only checks definitions that listen for the event', () => {
    const codes = evaluate(ACHIEVEMENTS, metrics, new Set(), { type: 'theme_changed' });
    expect(codes).toEqual([]);
    const hint = evaluate(ACHIEVEMENTS, metrics, new Set(), { type: 'hint_used' });
    expect(hint).toEqual([]);
  });

  it('checks everything when no event is given, so a fixed definition grants retroactively', () => {
    const codes = evaluate(ACHIEVEMENTS, metrics, new Set()).map((entry) => entry.code);
    expect(codes).toContain('first-win');
  });

  it('works with a custom definition and needs no change to the engine', () => {
    const custom: AchievementDefinition = {
      code: 'custom',
      name: 'Custom',
      description: 'Win twice.',
      group: 'progress',
      current: (m) => m.wins,
      target: 2,
      on: ['game_completed'],
      reward: { kind: 'theme', id: 'amoled' },
    };
    expect(evaluate([custom], metrics, new Set())).toEqual([]);
    const two = computeMetrics({ games: many(2) }, OPTIONS);
    expect(evaluate([custom], two, new Set())).toEqual([custom]);
  });
});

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
