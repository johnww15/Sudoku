import { CELL_COUNT } from '../gameplay/board/board';
import { applyStep, createState, hasContradiction, isComplete } from './state';
import type { BoardState, Step, TechniqueName } from './state';
import {
  boxLineReduction,
  hiddenPair,
  hiddenSingle,
  hiddenTriple,
  nakedPair,
  nakedSingle,
  nakedTriple,
  pointingPair,
  swordfish,
  xWing,
  xyWing,
} from './techniques/techniques';
import type { Technique } from './techniques/techniques';

/** Difficulty bands, easiest to hardest. */
export type Difficulty = 'easy' | 'medium' | 'hard' | 'insane';

export interface TechniqueInfo {
  name: TechniqueName;
  find: Technique;
  /** The easiest difficulty a puzzle needing this technique can have. */
  level: Difficulty;
  /** Contribution to the puzzle's technique score each time it is applied. */
  weight: number;
}

/**
 * Techniques in the order a human tries them: cheapest first. The solver always applies the first
 * technique that makes progress, so a technique appears in a trail only when nothing easier worked.
 */
export const TECHNIQUES: readonly TechniqueInfo[] = [
  { name: 'nakedSingle', find: nakedSingle, level: 'easy', weight: 1 },
  { name: 'hiddenSingle', find: hiddenSingle, level: 'easy', weight: 2 },
  { name: 'nakedPair', find: nakedPair, level: 'hard', weight: 8 },
  { name: 'hiddenPair', find: hiddenPair, level: 'hard', weight: 10 },
  { name: 'pointingPair', find: pointingPair, level: 'hard', weight: 7 },
  { name: 'boxLineReduction', find: boxLineReduction, level: 'hard', weight: 8 },
  { name: 'nakedTriple', find: nakedTriple, level: 'insane', weight: 16 },
  { name: 'hiddenTriple', find: hiddenTriple, level: 'insane', weight: 20 },
  { name: 'xWing', find: xWing, level: 'insane', weight: 24 },
  { name: 'xyWing', find: xyWing, level: 'insane', weight: 36 },
  { name: 'swordfish', find: swordfish, level: 'insane', weight: 44 },
];

export interface HumanSolveResult {
  /** True when the technique list alone filled every cell. */
  solved: boolean;
  /** The board when solving stopped. */
  grid: number[];
  /** Every deduction made, in order. */
  steps: Step[];
}

/** The next deduction available on a board, or null when none of the supported techniques apply. */
export function findNextStep(state: BoardState): Step | null {
  for (const { find } of TECHNIQUES) {
    const step = find(state);
    if (step) return step;
  }
  return null;
}

/** Solves with logic only (no guessing), recording each step. Mutates a copy of the grid. */
export function humanSolve(grid: readonly number[]): HumanSolveResult {
  const state = createState(grid);
  const steps: Step[] = [];
  // Every step places a digit or removes a candidate, so this bound can never be reached in practice.
  const maxSteps = CELL_COUNT * 10 * 2;
  while (!isComplete(state) && !hasContradiction(state) && steps.length < maxSteps) {
    const step = findNextStep(state);
    if (!step) break;
    applyStep(state, step);
    steps.push(step);
  }
  return { solved: isComplete(state) && !hasContradiction(state), grid: state.grid, steps };
}
