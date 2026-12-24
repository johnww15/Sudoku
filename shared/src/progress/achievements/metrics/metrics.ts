import { DIFFICULTY_ORDER } from '../../../engine/grader/grader';
import type { Difficulty } from '../../../engine/human-solver';
import { computeStats } from '../../stats/stats';
import type { StatsOptions } from '../../stats/stats';
import { THEME_IDS } from '../../../theme/theme';
import type { AchievementInput, AchievementMetrics } from '../types';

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
