import { describe, expect, it } from 'vitest';
import { computeStats, localDay, personalBests } from './stats';
import type { StatsGame } from './stats';

const DAY = 86_400_000;
/** Midday UTC on day n, so a plain UTC-based `dayOf` puts it on day n. */
const at = (day: number, hours = 12) => day * DAY + hours * 3_600_000;
const utcDay = (ms: number) => Math.floor(ms / DAY);

let counter = 0;
function game(patch: Partial<StatsGame> = {}): StatsGame {
  counter++;
  return {
    id: `g${counter}`,
    difficulty: 'easy',
    status: 'completed',
    elapsedMs: 100_000,
    mistakes: 0,
    hintsUsed: 0,
    endedAt: at(100),
    ...patch,
  };
}

const stats = (games: StatsGame[], today = 100) =>
  computeStats(games, { now: at(today), dayOf: utcDay });

describe('computeStats counts', () => {
  const cases: [string, StatsGame[], { played: number; won: number; winRate: number | null }][] = [
    ['no games', [], { played: 0, won: 0, winRate: null }],
    ['only abandoned', [game({ status: 'abandoned' })], { played: 1, won: 0, winRate: 0 }],
    ['only failed', [game({ status: 'failed' })], { played: 1, won: 0, winRate: 0 }],
    [
      'a mix',
      [game(), game(), game({ status: 'abandoned' }), game({ status: 'failed' })],
      { played: 4, won: 2, winRate: 0.5 },
    ],
  ];
  it.each(cases)('%s', (_name, games, expected) => {
    expect(stats(games)).toMatchObject(expected);
  });

  it('splits played into won, failed and abandoned', () => {
    const result = stats([
      game(),
      game({ status: 'failed' }),
      game({ status: 'abandoned' }),
      game({ status: 'abandoned' }),
    ]);
    expect([result.won, result.failed, result.abandoned]).toEqual([1, 1, 2]);
  });
});

describe('computeStats best times', () => {
  it('starts empty for every difficulty', () => {
    const { best } = stats([]);
    expect(Object.keys(best)).toEqual(['easy', 'medium', 'hard', 'insane']);
    expect(best.hard).toEqual({ overall: null, hintFree: null });
  });

  it('keeps hint-free and overall bests apart', () => {
    const { best } = stats([
      game({ elapsedMs: 90_000, hintsUsed: 2 }),
      game({ elapsedMs: 120_000, hintsUsed: 0 }),
      game({ elapsedMs: 150_000, hintsUsed: 0 }),
    ]);
    expect(best.easy).toEqual({ overall: 90_000, hintFree: 120_000 });
  });

  it('ignores games that were not won', () => {
    const { best } = stats([
      game({ status: 'abandoned', elapsedMs: 1000 }),
      game({ status: 'failed', elapsedMs: 2000 }),
      game({ elapsedMs: 60_000, hintsUsed: 1 }),
    ]);
    expect(best.easy).toEqual({ overall: 60_000, hintFree: null });
  });

  it('keeps difficulties separate and handles ties', () => {
    const { best } = stats([
      game({ difficulty: 'hard', elapsedMs: 300_000 }),
      game({ difficulty: 'hard', elapsedMs: 300_000 }),
      game({ difficulty: 'easy', elapsedMs: 80_000 }),
    ]);
    expect(best.hard.overall).toBe(300_000);
    expect(best.easy.overall).toBe(80_000);
    expect(best.medium.overall).toBeNull();
  });
});

describe('computeStats streaks', () => {
  const played = (...days: number[]) => days.map((day) => game({ endedAt: at(day) }));

  const cases: [string, number[], number, { current: number; longest: number }][] = [
    ['no games', [], 100, { current: 0, longest: 0 }],
    ['one game today', [100], 100, { current: 1, longest: 1 }],
    ['one game yesterday keeps it alive', [99], 100, { current: 1, longest: 1 }],
    ['a gap of a day breaks the current streak', [97, 98], 100, { current: 0, longest: 2 }],
    ['consecutive days', [98, 99, 100], 100, { current: 3, longest: 3 }],
    ['several games in one day count once', [100, 100, 100], 100, { current: 1, longest: 1 }],
    ['the longest can be in the past', [10, 11, 12, 13, 99, 100], 100, { current: 2, longest: 4 }],
    ['unordered input', [100, 98, 99], 100, { current: 3, longest: 3 }],
    ['games dated in the future count as today', [101], 100, { current: 1, longest: 1 }],
  ];
  it.each(cases)('%s', (_name, days, today, expected) => {
    expect(stats(played(...days), today).streak).toEqual(expected);
  });

  it('counts abandoned and failed games as playing', () => {
    const games = [game({ status: 'abandoned', endedAt: at(99) }), game({ endedAt: at(100) })];
    expect(stats(games).streak.current).toBe(2);
  });

  it('puts late evening and just after midnight on different days', () => {
    const late = at(99, 23.9);
    const early = at(100, 0.1);
    expect(stats([game({ endedAt: late }), game({ endedAt: early })]).streak.current).toBe(2);
  });
});

describe('localDay', () => {
  it('goes up by exactly one across midnight, whatever the time zone', () => {
    const before = new Date(2026, 5, 10, 23, 59).getTime();
    const after = new Date(2026, 5, 11, 0, 1).getTime();
    expect(localDay(after) - localDay(before)).toBe(1);
  });

  it('is the same for any time on the same local day', () => {
    expect(localDay(new Date(2026, 5, 10, 0, 0, 1).getTime())).toBe(
      localDay(new Date(2026, 5, 10, 23, 59, 59).getTime()),
    );
  });

  it('does not skip or repeat a day over the spring and autumn clock changes', () => {
    for (const month of [2, 9, 10]) {
      for (let date = 1; date <= 31; date++) {
        const a = new Date(2026, month, date, 12);
        const b = new Date(2026, month, date + 1, 12);
        if (a.getMonth() !== month || b.getMonth() !== a.getMonth()) continue;
        expect(localDay(b.getTime()) - localDay(a.getTime())).toBe(1);
      }
    }
  });
});

describe('personalBests', () => {
  it('flags a first win, and a hint-free one', () => {
    expect(personalBests([], game())).toEqual({
      firstWin: true,
      bestOverall: false,
      bestHintFree: true,
    });
    expect(personalBests([], game({ hintsUsed: 1 })).bestHintFree).toBe(false);
  });

  it('flags a faster time than every earlier win of the same difficulty', () => {
    const earlier = [game({ elapsedMs: 100_000 }), game({ elapsedMs: 90_000 })];
    expect(personalBests(earlier, game({ elapsedMs: 80_000 })).bestOverall).toBe(true);
    expect(personalBests(earlier, game({ elapsedMs: 90_000 })).bestOverall).toBe(false);
    expect(personalBests(earlier, game({ elapsedMs: 80_000 })).firstWin).toBe(false);
  });

  it('judges hint-free results against hint-free results only', () => {
    const earlier = [game({ elapsedMs: 60_000, hintsUsed: 2 }), game({ elapsedMs: 120_000 })];
    // Slower than the hinted best, but a new hint-free best.
    const result = personalBests(earlier, game({ elapsedMs: 100_000 }));
    expect(result).toMatchObject({ bestOverall: false, bestHintFree: true });
  });

  it('treats the first hint-free win as a hint-free best', () => {
    const earlier = [game({ elapsedMs: 60_000, hintsUsed: 2 })];
    expect(personalBests(earlier, game({ elapsedMs: 200_000 })).bestHintFree).toBe(true);
  });

  it('ignores other difficulties, unfinished games and the game itself', () => {
    const me = game({ elapsedMs: 50_000 });
    const earlier = [
      game({ difficulty: 'hard', elapsedMs: 1000 }),
      game({ status: 'abandoned', elapsedMs: 1000 }),
      me,
    ];
    expect(personalBests(earlier, me)).toMatchObject({ firstWin: true });
  });

  it('flags nothing for a game that was not won', () => {
    expect(personalBests([], game({ status: 'failed' }))).toEqual({
      firstWin: false,
      bestOverall: false,
      bestHintFree: false,
    });
  });
});
