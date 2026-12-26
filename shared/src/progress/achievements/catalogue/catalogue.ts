import type { Difficulty } from '../../../engine/human-solver';
import { THEME_IDS } from '../../../theme/theme';
import type {
  AchievementDefinition,
  AchievementEventType,
  AchievementMetrics,
  AchievementReward,
} from '../types';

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
    reward: { kind: 'palette', id: 'rose' },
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
    reward: { kind: 'palette', id: 'gold' },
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

/** The achievement that unlocks a choice, or undefined when anyone may make it. */
export function rewardFor(
  kind: AchievementReward['kind'],
  id: string,
): AchievementDefinition | undefined {
  return ACHIEVEMENTS.find((entry) => entry.reward?.kind === kind && entry.reward.id === id);
}
