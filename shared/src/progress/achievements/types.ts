import type { Difficulty } from '../../engine/human-solver';
import type { StatsGame } from '../stats/stats';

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
