import { describe, expect, it } from 'vitest';
import { formatPuzzle, parsePuzzle } from '../../gameplay/board/board';
import { GRADED_PUZZLES } from '../../testing/fixtures/graded-puzzles';
import { SAMPLE_PUZZLE } from '../../testing/fixtures/sample-puzzle';
import { DIFFICULTY_THRESHOLDS, gradePuzzle, levelForScore } from './grader';
import { findNextStep, humanSolve, TECHNIQUES } from '../human-solver';
import { checkPuzzle, solve } from '../solver/solver';
import { createState } from '../state';
import { randomPuzzle } from '../../testing/test-helpers';

const ADVANCED = ['nakedTriple', 'hiddenTriple', 'xWing', 'xyWing', 'swordfish'];

/** Unique puzzles that the supported techniques cannot finish (they would need guessing). */
const BEYOND_TECHNIQUES = [
  '800000000003600000070090200050007000000045700000100030001000068008500010090000400',
];

describe('graded corpus', () => {
  it('has examples for every level', () => {
    for (const level of ['easy', 'medium', 'hard', 'insane']) {
      expect(GRADED_PUZZLES.filter((p) => p.difficulty === level).length).toBeGreaterThanOrEqual(4);
    }
  });

  describe.each(GRADED_PUZZLES)('$difficulty / $hardestTechnique', (entry) => {
    const grid = parsePuzzle(entry.puzzle);

    it('is a unique puzzle', () => {
      expect(checkPuzzle(grid).status).toBe('unique');
    });

    it('is graded as recorded', () => {
      const grade = gradePuzzle(entry.puzzle);
      expect(grade.difficulty).toBe(entry.difficulty);
      expect(grade.hardestTechnique).toBe(entry.hardestTechnique);
      expect(grade.solvedByTechniques).toBe(true);
      expect(grade.score).toBeGreaterThanOrEqual(Math.floor(entry.score * 0.75));
      expect(grade.score).toBeLessThanOrEqual(Math.ceil(entry.score * 1.25));
    });

    it('is solved by logic to the same grid as backtracking', () => {
      const result = humanSolve(grid);
      expect(result.solved).toBe(true);
      expect(result.grid).toEqual(solve(grid));
    });

    it('only needs triples, fish or wings when it is Insane', () => {
      const used = Object.keys(gradePuzzle(entry.puzzle).techniqueCounts);
      const advanced = used.some((name) => ADVANCED.includes(name));
      expect(advanced).toBe(entry.difficulty === 'insane');
    });
  });
});

describe('gradePuzzle', () => {
  it('grades the sample puzzle as medium and reports its details', () => {
    const grade = gradePuzzle(SAMPLE_PUZZLE.puzzle);
    expect(grade.status).toBe('unique');
    expect(grade.solutionCount).toBe(1);
    expect(grade.difficulty).toBe('medium');
    expect(grade.givens).toBe(30);
    expect(grade.score).toBeGreaterThan(0);
    expect(Object.values(grade.techniqueCounts).reduce((a, b) => a + (b ?? 0), 0)).toBeGreaterThan(
      0,
    );
  });

  it('accepts a grid of numbers as well as a string', () => {
    expect(gradePuzzle(parsePuzzle(SAMPLE_PUZZLE.puzzle)).difficulty).toBe('medium');
  });

  it('gives no difficulty to a puzzle with several solutions', () => {
    const grade = gradePuzzle('0'.repeat(81));
    expect(grade.status).toBe('multiple');
    expect(grade.difficulty).toBeNull();
  });

  it('gives no difficulty to a puzzle with clashing givens', () => {
    const grade = gradePuzzle('55' + '0'.repeat(79));
    expect(grade.status).toBe('invalid');
    expect(grade.difficulty).toBeNull();
  });

  it('gives no difficulty to an unsolvable puzzle', () => {
    const grade = gradePuzzle('123456780' + '00000000' + '9' + '0'.repeat(63));
    expect(grade.status).toBe('unsolvable');
    expect(grade.difficulty).toBeNull();
  });

  it.each(BEYOND_TECHNIQUES)(
    'refuses to grade a unique puzzle that needs guessing (%s)',
    (puzzle) => {
      const grade = gradePuzzle(puzzle);
      expect(grade.status).toBe('unique');
      expect(grade.solvedByTechniques).toBe(false);
      expect(grade.difficulty).toBeNull();
    },
  );

  it('rejects a malformed puzzle string', () => {
    expect(() => gradePuzzle('123')).toThrow();
  });
});

describe('difficulty thresholds', () => {
  it('maps scores to the highest level whose minimum they reach', () => {
    expect(levelForScore(0)).toBe('easy');
    expect(levelForScore(DIFFICULTY_THRESHOLDS.medium.minScore - 1)).toBe('easy');
    expect(levelForScore(DIFFICULTY_THRESHOLDS.medium.minScore)).toBe('medium');
    expect(levelForScore(DIFFICULTY_THRESHOLDS.hard.minScore)).toBe('hard');
    expect(levelForScore(DIFFICULTY_THRESHOLDS.insane.minScore)).toBe('insane');
    expect(levelForScore(10_000)).toBe('insane');
  });

  it('has minimum scores that rise with difficulty', () => {
    const { easy, medium, hard, insane } = DIFFICULTY_THRESHOLDS;
    expect(easy.minScore).toBeLessThan(medium.minScore);
    expect(medium.minScore).toBeLessThan(hard.minScore);
    expect(hard.minScore).toBeLessThan(insane.minScore);
  });

  it('lists techniques whose weights never fall below an easier level', () => {
    const weight = (level: string) =>
      TECHNIQUES.filter((t) => t.level === level).map((t) => t.weight);
    expect(Math.max(...weight('easy'))).toBeLessThan(Math.min(...weight('medium')));
    expect(Math.max(...weight('medium'))).toBeLessThan(Math.min(...weight('hard')));
    expect(Math.max(...weight('hard'))).toBeLessThan(Math.min(...weight('insane')));
  });
});

describe('findNextStep', () => {
  it('returns the next logical step on a board', () => {
    const step = findNextStep(createState(parsePuzzle(SAMPLE_PUZZLE.puzzle)));
    expect(step).not.toBeNull();
    expect(step?.technique).toBe('nakedSingle');
    const placement = step?.placements[0];
    expect(placement?.digit).toBe(Number(SAMPLE_PUZZLE.solution[placement?.cell ?? 0]));
  });

  it('returns null when the board is already solved', () => {
    expect(findNextStep(createState(parsePuzzle(SAMPLE_PUZZLE.solution)))).toBeNull();
  });
});

describe('soundness over many random puzzles', () => {
  it('never places a wrong digit or removes a correct candidate', () => {
    let advancedSeen = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const { puzzle, solution } = randomPuzzle(seed, 24 + (seed % 16));
      const result = humanSolve(puzzle);
      for (const step of result.steps) {
        for (const { cell, digit } of step.placements) {
          expect(digit, `seed ${seed} ${step.technique}`).toBe(solution[cell]);
        }
        for (const { cell, digit } of step.eliminations) {
          expect(digit, `seed ${seed} ${step.technique}`).not.toBe(solution[cell]);
        }
        if (ADVANCED.includes(step.technique)) advancedSeen++;
      }
      if (result.solved) expect(formatPuzzle(result.grid)).toBe(formatPuzzle(solution));
    }
    // Make sure the run actually exercised the advanced techniques.
    expect(advancedSeen).toBeGreaterThan(0);
  });
});

describe('performance', () => {
  it('grades puzzles quickly', () => {
    const entries = GRADED_PUZZLES.map((p) => p.puzzle);
    const started = Date.now();
    for (const puzzle of entries) gradePuzzle(puzzle);
    const perPuzzle = (Date.now() - started) / entries.length;
    // Generous bounds for slow CI machines; typical cost is a few milliseconds.
    expect(perPuzzle).toBeLessThan(50);
  });

  it('checks uniqueness of the hardest corpus puzzles in well under a second', () => {
    const hardest = GRADED_PUZZLES.filter((p) => p.difficulty === 'insane');
    for (const { puzzle } of hardest) {
      const started = Date.now();
      checkPuzzle(parsePuzzle(puzzle));
      expect(Date.now() - started).toBeLessThan(500);
    }
  });
});
