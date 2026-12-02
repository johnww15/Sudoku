import { parsePuzzle } from '../board';
import { humanSolve, TECHNIQUES } from './human-solver';
import type { Difficulty } from './human-solver';
import { checkPuzzle } from './solver';
import type { PuzzleStatus } from './solver';
import type { TechniqueName } from './state';

export type { Difficulty } from './human-solver';

export const DIFFICULTY_ORDER: readonly Difficulty[] = ['easy', 'medium', 'hard', 'insane'];

/**
 * The one place difficulty is tuned.
 *
 * A puzzle's level is the hardest technique level it needs (see `TECHNIQUES` in human-solver.ts,
 * where each technique's `level` and `weight` live). The score, the sum of the weights of every
 * step taken, is a tiebreaker: a puzzle is promoted to a level when its score reaches that
 * level's `minScore`, even if it only needs easier techniques.
 */
export const DIFFICULTY_THRESHOLDS: Readonly<Record<Difficulty, { minScore: number }>> = {
  easy: { minScore: 0 },
  medium: { minScore: 100 },
  hard: { minScore: 160 },
  insane: { minScore: 260 },
};

export interface Grade {
  status: PuzzleStatus;
  solutionCount: number;
  /** Null unless the puzzle is unique and solvable with the supported techniques alone. */
  difficulty: Difficulty | null;
  /** True when logic alone completed the grid. A unique puzzle can still be false (needs guessing). */
  solvedByTechniques: boolean;
  hardestTechnique: TechniqueName | null;
  score: number;
  /** How many times each technique was applied. */
  techniqueCounts: Partial<Record<TechniqueName, number>>;
  /** Number of given digits in the puzzle. */
  givens: number;
}

const levelRank = (level: Difficulty): number => DIFFICULTY_ORDER.indexOf(level);

/** The highest difficulty whose `minScore` the score reaches. */
export function levelForScore(score: number): Difficulty {
  let level: Difficulty = 'easy';
  for (const candidate of DIFFICULTY_ORDER) {
    if (score >= DIFFICULTY_THRESHOLDS[candidate].minScore) level = candidate;
  }
  return level;
}

/** Grades an 81-character puzzle string or a grid of 81 numbers. */
export function gradePuzzle(puzzle: string | readonly number[]): Grade {
  const grid = typeof puzzle === 'string' ? parsePuzzle(puzzle) : puzzle;
  const check = checkPuzzle(grid);
  const givens = grid.filter((value) => value !== 0).length;
  const base: Grade = {
    status: check.status,
    solutionCount: check.solutionCount,
    difficulty: null,
    solvedByTechniques: false,
    hardestTechnique: null,
    score: 0,
    techniqueCounts: {},
    givens,
  };
  if (check.status !== 'unique') return base;

  const result = humanSolve(grid);
  const counts: Partial<Record<TechniqueName, number>> = {};
  let score = 0;
  let hardestWeight = 0;
  let hardestTechnique: TechniqueName | null = null;
  let hardestLevel: Difficulty = 'easy';
  for (const { technique } of result.steps) {
    counts[technique] = (counts[technique] ?? 0) + 1;
    const info = TECHNIQUES.find((candidate) => candidate.name === technique);
    if (!info) continue;
    score += info.weight;
    if (info.weight > hardestWeight) {
      hardestWeight = info.weight;
      hardestTechnique = info.name;
    }
    if (levelRank(info.level) > levelRank(hardestLevel)) hardestLevel = info.level;
  }

  const scoreLevel = levelForScore(score);
  const difficulty = levelRank(scoreLevel) > levelRank(hardestLevel) ? scoreLevel : hardestLevel;
  return {
    ...base,
    solvedByTechniques: result.solved,
    difficulty: result.solved ? difficulty : null,
    hardestTechnique,
    score,
    techniqueCounts: counts,
  };
}
