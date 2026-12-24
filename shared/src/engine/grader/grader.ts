import { parsePuzzle } from '../../gameplay/board/board';
import { humanSolve, TECHNIQUES } from '../human-solver';
import type { Difficulty } from '../human-solver';
import { checkPuzzle } from '../solver/solver';
import type { PuzzleStatus } from '../solver/solver';
import type { TechniqueName } from '../state';

export type { Difficulty } from '../human-solver';

export const DIFFICULTY_ORDER: readonly Difficulty[] = ['easy', 'medium', 'hard', 'insane'];

/**
 * The one place difficulty is tuned.
 *
 * A puzzle's level is the hardest technique level it needs (see `TECHNIQUES` in human-solver.ts,
 * where each technique's `level` and `weight` live). The score, the sum of the weights of every
 * step taken, can lift a puzzle higher: it is promoted to a level when its score reaches that
 * level's `minScore`, even if it only needs easier techniques.
 *
 * Easy and Medium both need only singles, so the score is what separates them. A singles-only
 * puzzle scores about one point per empty cell (plus one per hidden single), so a score of 40 or
 * more means roughly 41 or fewer givens. Pairs, pointing pairs and box/line reduction make a puzzle
 * Hard; triples, X-Wing, XY-Wing and Swordfish make it Insane.
 */
export const DIFFICULTY_THRESHOLDS: Readonly<Record<Difficulty, { minScore: number }>> = {
  easy: { minScore: 0 },
  medium: { minScore: 40 },
  hard: { minScore: 100 },
  insane: { minScore: 200 },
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
