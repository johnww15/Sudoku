import { DIFFICULTY_ORDER } from '../../engine/grader/grader';
import type { Difficulty } from '../../engine/human-solver';
import { computeStats } from '../stats/stats';
import type { StatsGame, StatsOptions } from '../stats/stats';
import { THEME_IDS } from '../../theme/theme';

/** Things that happen in the app which may unlock an achievement. */
export type AchievementEvent =
  | { type: 'game_completed' }
  | { type: 'game_abandoned' }
  | { type: 'hint_used' }
  | { type: 'theme_changed' }
  | { type: 'day_rolled_over' };

export type AchievementEventType = AchievementEvent['type'];

/** Everything a definition can measure, rebuilt from the game history each time. */
export interface AchievementMetrics {
  played: number;
  wins: number;
  winsByDifficulty: Record<Difficulty, number>;
  abandoned: number;
  hintFreeWins: number;
  hintFreeWinsByDifficulty: Record<Difficulty, number>;
  /** The longest run of wins in a row with no hint used. Failed and abandoned games do not break it. */
  longestHintFreeRun: number;
  /** Wins with no mistakes. */
  flawlessWins: number;
  /** Wins with neither mistakes nor hints. */
  perfectWins: number;
  /** Fastest hint-free win per difficulty, or null. */
  bestHintFreeMs: Record<Difficulty, number | null>;
  /** The longest play-day streak, in days. */
  longestStreak: number;
  themesTried: number;
}

export interface AchievementInput {
  games: readonly StatsGame[];
  /** The themes the player has used, in any order. Unknown entries are ignored. */
  themesTried?: readonly string[];
}

const perDifficulty = <T>(make: () => T): Record<Difficulty, T> =>
  Object.fromEntries(DIFFICULTY_ORDER.map((level) => [level, make()])) as Record<Difficulty, T>;

/** Measures a game history. Pure: the same games always give the same numbers. */
export function computeMetrics(
  input: AchievementInput,
  options: StatsOptions = {},
): AchievementMetrics {
  const { games, themesTried = [] } = input;
  const stats = computeStats(games, options);
  const winsByDifficulty = perDifficulty(() => 0);
  const hintFreeWinsByDifficulty = perDifficulty(() => 0);
  let flawlessWins = 0;
  let perfectWins = 0;
  let hintFreeWins = 0;
  let run = 0;
  let longestHintFreeRun = 0;

  const wins = games
    .filter((game) => game.status === 'completed')
    .sort((a, b) => a.endedAt - b.endedAt);
  for (const game of wins) {
    winsByDifficulty[game.difficulty]++;
    const hintFree = game.hintsUsed === 0;
    if (hintFree) {
      hintFreeWins++;
      hintFreeWinsByDifficulty[game.difficulty]++;
      run++;
      longestHintFreeRun = Math.max(longestHintFreeRun, run);
    } else {
      run = 0;
    }
    if (game.mistakes === 0) {
      flawlessWins++;
      if (hintFree) perfectWins++;
    }
  }

  const known = new Set<string>(THEME_IDS);
  return {
    played: stats.played,
    wins: stats.won,
    winsByDifficulty,
    abandoned: stats.abandoned,
    hintFreeWins,
    hintFreeWinsByDifficulty,
    longestHintFreeRun,
    flawlessWins,
    perfectWins,
    bestHintFreeMs: Object.fromEntries(
      DIFFICULTY_ORDER.map((level) => [level, stats.best[level].hintFree]),
    ) as Record<Difficulty, number | null>,
    longestStreak: stats.streak.longest,
    themesTried: new Set(themesTried.filter((id) => known.has(id))).size,
  };
}

export type AchievementGroup = 'progress' | 'skill' | 'streaks' | 'collection' | 'secret';

/** Something a player can unlock as a reward. Consumed by the personalisation work in SUD-017. */
export interface AchievementReward {
  kind: 'theme' | 'palette' | 'font';
  id: string;
}

export interface AchievementDefinition {
  /** Stable identifier, used in storage and when merging between devices. Never change it. */
  code: string;
  name: string;
  description: string;
  group: AchievementGroup;
  /** Secret achievements show neither name nor description until unlocked. */
  secret?: boolean;
  /** How far along the player is. Unlocked when this reaches `target`. */
  current: (metrics: AchievementMetrics) => number;
  target: number;
  /** The events after which this is worth checking. */
  on: readonly AchievementEventType[];
  reward?: AchievementReward;
}

export interface Unlock {
  code: string;
  /** When it was unlocked, in milliseconds since the epoch. */
  unlockedAt: number;
}

const COMPLETED: readonly AchievementEventType[] = ['game_completed'];

/** Fastest-time achievements: `current` is 1 once a hint-free win beats the limit. */
function speed(level: Difficulty, minutes: number) {
  return (m: AchievementMetrics) => {
    const best = m.bestHintFreeMs[level];
    return best !== null && best <= minutes * 60_000 ? 1 : 0;
  };
}

/**
 * The launch catalogue. Thresholds are plain numbers here so they are easy to tune; adding an
 * achievement is adding an entry, with no change to the engine.
 */
export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  {
    code: 'first-win',
    name: 'First win',
    description: 'Solve your first puzzle.',
    group: 'progress',
    current: (m) => m.wins,
    target: 1,
    on: COMPLETED,
  },
  {
    code: 'ten-wins',
    name: 'Getting the hang of it',
    description: 'Solve 10 puzzles.',
    group: 'progress',
    current: (m) => m.wins,
    target: 10,
    on: COMPLETED,
  },
  {
    code: 'fifty-wins',
    name: 'Regular solver',
    description: 'Solve 50 puzzles.',
    group: 'progress',
    current: (m) => m.wins,
    target: 50,
    on: COMPLETED,
  },
  {
    code: 'hundred-wins',
    name: 'Centurion',
    description: 'Solve 100 puzzles.',
    group: 'progress',
    current: (m) => m.wins,
    target: 100,
    on: COMPLETED,
  },
  {
    code: 'twenty-five-played',
    name: 'Dedicated',
    description: 'Play 25 games, won or not.',
    group: 'progress',
    current: (m) => m.played,
    target: 25,
    on: ['game_completed', 'game_abandoned'],
  },
  {
    code: 'first-medium',
    name: 'Stepping up',
    description: 'Solve a Medium puzzle.',
    group: 'progress',
    current: (m) => m.winsByDifficulty.medium,
    target: 1,
    on: COMPLETED,
  },
  {
    code: 'first-hard',
    name: 'Hard to beat',
    description: 'Solve a Hard puzzle.',
    group: 'progress',
    current: (m) => m.winsByDifficulty.hard,
    target: 1,
    on: COMPLETED,
  },
  {
    code: 'first-insane',
    name: 'Insane in the brain',
    description: 'Solve an Insane puzzle.',
    group: 'progress',
    current: (m) => m.winsByDifficulty.insane,
    target: 1,
    on: COMPLETED,
  },
  {
    code: 'hint-free-win',
    name: 'On your own',
    description: 'Solve a puzzle without using a hint.',
    group: 'skill',
    current: (m) => m.hintFreeWins,
    target: 1,
    on: COMPLETED,
  },
  {
    code: 'hint-free-hard',
    name: 'No help needed',
    description: 'Solve a Hard puzzle without using a hint.',
    group: 'skill',
    current: (m) => m.hintFreeWinsByDifficulty.hard,
    target: 1,
    on: COMPLETED,
  },
  {
    code: 'hint-free-insane',
    name: 'Mastermind',
    description: 'Solve an Insane puzzle without using a hint.',
    group: 'skill',
    current: (m) => m.hintFreeWinsByDifficulty.insane,
    target: 1,
    on: COMPLETED,
  },
  {
    code: 'hint-free-run',
    name: 'Self-reliant',
    description: 'Solve 5 puzzles in a row without using a hint.',
    group: 'skill',
    current: (m) => m.longestHintFreeRun,
    target: 5,
    on: COMPLETED,
  },
  {
    code: 'flawless',
    name: 'Flawless',
    description: 'Solve a puzzle without a single mistake.',
    group: 'skill',
    current: (m) => m.flawlessWins,
    target: 1,
    on: COMPLETED,
  },
  {
    code: 'ten-flawless',
    name: 'Steady hands',
    description: 'Solve 10 puzzles without a single mistake.',
    group: 'skill',
    current: (m) => m.flawlessWins,
    target: 10,
    on: COMPLETED,
  },
  {
    code: 'quick-easy',
    name: 'Quick start',
    description: 'Solve an Easy puzzle in 3 minutes or less, with no hints.',
    group: 'skill',
    current: speed('easy', 3),
    target: 1,
    on: COMPLETED,
  },
  {
    code: 'quick-medium',
    name: 'In a flash',
    description: 'Solve a Medium puzzle in 6 minutes or less, with no hints.',
    group: 'skill',
    current: speed('medium', 6),
    target: 1,
    on: COMPLETED,
  },
  {
    code: 'quick-hard',
    name: 'Lightning',
    description: 'Solve a Hard puzzle in 10 minutes or less, with no hints.',
    group: 'skill',
    current: speed('hard', 10),
    target: 1,
    on: COMPLETED,
  },
  {
    code: 'streak-3',
    name: 'Habit forming',
    description: 'Play on 3 days in a row.',
    group: 'streaks',
    current: (m) => m.longestStreak,
    target: 3,
    on: ['game_completed', 'game_abandoned', 'day_rolled_over'],
  },
  {
    code: 'streak-7',
    name: 'A full week',
    description: 'Play on 7 days in a row.',
    group: 'streaks',
    current: (m) => m.longestStreak,
    target: 7,
    on: ['game_completed', 'game_abandoned', 'day_rolled_over'],
  },
  {
    code: 'streak-30',
    name: 'Creature of habit',
    description: 'Play on 30 days in a row.',
    group: 'streaks',
    current: (m) => m.longestStreak,
    target: 30,
    on: ['game_completed', 'game_abandoned', 'day_rolled_over'],
  },
  {
    code: 'all-themes',
    name: 'Window shopper',
    description: 'Try every theme.',
    group: 'collection',
    current: (m) => m.themesTried,
    target: THEME_IDS.length,
    on: ['theme_changed'],
  },
  {
    code: 'perfectionist',
    name: 'Perfectionist',
    description: 'Solve 10 puzzles with no mistakes and no hints.',
    group: 'secret',
    secret: true,
    current: (m) => m.perfectWins,
    target: 10,
    on: COMPLETED,
  },
  {
    code: 'fresh-start',
    name: 'Fresh start',
    description: 'Leave 5 games unfinished.',
    group: 'secret',
    secret: true,
    current: (m) => m.abandoned,
    target: 5,
    on: ['game_abandoned'],
  },
  {
    code: 'insane-regular',
    name: 'Unfazed',
    description: 'Solve 5 Insane puzzles without using a hint.',
    group: 'secret',
    secret: true,
    current: (m) => m.hintFreeWinsByDifficulty.insane,
    target: 5,
    on: COMPLETED,
  },
];

/** True once a definition's target has been reached. */
export function isEarned(definition: AchievementDefinition, metrics: AchievementMetrics): boolean {
  return definition.current(metrics) >= definition.target;
}

/**
 * The achievements newly earned because of `event`. Anything in `unlocked` is skipped, so
 * evaluating the same history again never awards the same achievement twice. Pass no event to
 * check everything, which is how a corrected definition grants retroactively.
 */
export function evaluate(
  definitions: readonly AchievementDefinition[],
  metrics: AchievementMetrics,
  unlocked: ReadonlySet<string>,
  event?: AchievementEvent,
): AchievementDefinition[] {
  return definitions.filter(
    (definition) =>
      !unlocked.has(definition.code) &&
      (event === undefined || definition.on.includes(event.type)) &&
      isEarned(definition, metrics),
  );
}
