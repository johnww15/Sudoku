import type { Difficulty } from '../../engine/human-solver';
import { DIFFICULTY_ORDER } from '../../engine/grader/grader';

/** The part of a finished game that statistics need. The app's game records satisfy it. */
export interface StatsGame {
  id: string;
  difficulty: Difficulty;
  status: 'completed' | 'failed' | 'abandoned';
  elapsedMs: number;
  mistakes: number;
  hintsUsed: number;
  /** When the game ended, in milliseconds since the epoch. */
  endedAt: number;
}

export interface BestTimes {
  /** Fastest completed game, with or without hints; null until one is completed. */
  overall: number | null;
  /** Fastest completed game that used no hints. */
  hintFree: number | null;
}

export interface Stats {
  /** Every game that ended: completed, failed or abandoned. */
  played: number;
  won: number;
  failed: number;
  abandoned: number;
  /** `won / played` as a fraction from 0 to 1, or null when nothing has been played. */
  winRate: number | null;
  best: Record<Difficulty, BestTimes>;
  /** Days in a row (local calendar) with at least one game played. */
  streak: { current: number; longest: number };
}

export interface StatsOptions {
  /** The current time; defaults to now. */
  now?: number;
  /** Maps a time to a whole number of local calendar days; defaults to the device's own days. */
  dayOf?: (ms: number) => number;
}

const MS_PER_DAY = 86_400_000;

/**
 * The local calendar day of a time, as a number that goes up by exactly one per day. Built from the
 * local year, month and date, so daylight saving shifts and a changed time zone never skip or
 * repeat a day.
 */
export function localDay(ms: number): number {
  const date = new Date(ms);
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY);
}

function streaks(days: ReadonlySet<number>, today: number): { current: number; longest: number } {
  const sorted = [...days].sort((a, b) => a - b);
  let longest = 0;
  let run = 0;
  let previous: number | null = null;
  for (const day of sorted) {
    run = previous !== null && day === previous + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = day;
  }
  // A streak is still alive if the last game was today or yesterday. Games dated in the future
  // (a clock set back since) count as today rather than breaking or inflating anything.
  const last = previous;
  const current = last !== null && last >= today - 1 ? run : 0;
  return { current, longest };
}

/** All statistics, derived from the game list alone so they can be rebuilt at any time. */
export function computeStats(games: readonly StatsGame[], options: StatsOptions = {}): Stats {
  const { now = Date.now(), dayOf = localDay } = options;
  const best = Object.fromEntries(
    DIFFICULTY_ORDER.map((level): [Difficulty, BestTimes] => [
      level,
      { overall: null, hintFree: null },
    ]),
  ) as Record<Difficulty, BestTimes>;

  let won = 0;
  let failed = 0;
  let abandoned = 0;
  const days = new Set<number>();
  for (const game of games) {
    days.add(dayOf(game.endedAt));
    if (game.status === 'failed') failed++;
    else if (game.status === 'abandoned') abandoned++;
    else {
      won++;
      const times = best[game.difficulty];
      times.overall =
        times.overall === null ? game.elapsedMs : Math.min(times.overall, game.elapsedMs);
      if (game.hintsUsed === 0) {
        times.hintFree =
          times.hintFree === null ? game.elapsedMs : Math.min(times.hintFree, game.elapsedMs);
      }
    }
  }

  const played = games.length;
  return {
    played,
    won,
    failed,
    abandoned,
    winRate: played === 0 ? null : won / played,
    best,
    streak: streaks(days, dayOf(now)),
  };
}

export interface PersonalBests {
  /** The first completed game of this difficulty. */
  firstWin: boolean;
  /** Faster than every earlier completed game of this difficulty. */
  bestOverall: boolean;
  /** Hint-free, and faster than every earlier hint-free game (or the first hint-free one). */
  bestHintFree: boolean;
}

/** What is notable about `game` compared with the games played before it. */
export function personalBests(previous: readonly StatsGame[], game: StatsGame): PersonalBests {
  const none = { firstWin: false, bestOverall: false, bestHintFree: false };
  if (game.status !== 'completed') return none;
  const earlier = previous.filter(
    (other) =>
      other.id !== game.id && other.status === 'completed' && other.difficulty === game.difficulty,
  );
  if (earlier.length === 0) return { ...none, firstWin: true, bestHintFree: game.hintsUsed === 0 };
  const fastest = Math.min(...earlier.map((other) => other.elapsedMs));
  const earlierHintFree = earlier.filter((other) => other.hintsUsed === 0);
  const fastestHintFree = Math.min(...earlierHintFree.map((other) => other.elapsedMs));
  return {
    firstWin: false,
    bestOverall: game.elapsedMs < fastest,
    bestHintFree:
      game.hintsUsed === 0 && (earlierHintFree.length === 0 || game.elapsedMs < fastestHintFree),
  };
}
