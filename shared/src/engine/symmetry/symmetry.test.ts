import { describe, expect, it } from 'vitest';
import { parsePuzzle } from '../../gameplay/board/board';
import { GRADED_PUZZLES } from '../../testing/fixtures/graded-puzzles';
import { SAMPLE_PUZZLE } from '../../testing/fixtures/sample-puzzle';
import { gradePuzzle } from '../grader/grader';
import { checkPuzzle } from '../solver/solver';
import { SYMMETRY_GROUP, applyCellMap, canonicalForm, disguisePuzzle } from './symmetry';

const SEEDS = Array.from({ length: 25 }, (_, i) => i + 1);

describe('symmetry group', () => {
  it('has 288 distinct transformations including the identity', () => {
    expect(SYMMETRY_GROUP).toHaveLength(288);
    expect(new Set(SYMMETRY_GROUP.map((map) => map.join(','))).size).toBe(288);
    expect(SYMMETRY_GROUP.some((map) => map.every((source, i) => source === i))).toBe(true);
  });

  it('only rearranges cells', () => {
    for (const map of SYMMETRY_GROUP) {
      expect([...map].sort((a, b) => a - b)).toEqual(Array.from({ length: 81 }, (_, i) => i));
    }
  });
});

describe('canonicalForm', () => {
  const puzzles = [SAMPLE_PUZZLE.puzzle, ...GRADED_PUZZLES.map((p) => p.puzzle)];

  it('is the same for every transformation in the group', () => {
    for (const puzzle of puzzles.slice(0, 6)) {
      const grid = parsePuzzle(puzzle);
      const expected = canonicalForm(grid);
      for (const map of SYMMETRY_GROUP) {
        expect(canonicalForm(applyCellMap(grid, map))).toBe(expected);
      }
    }
  });

  it('ignores how digits are labelled', () => {
    const grid = parsePuzzle(SAMPLE_PUZZLE.puzzle);
    const swapped = grid.map((digit) => (digit === 0 ? 0 : 10 - digit));
    expect(canonicalForm(swapped)).toBe(canonicalForm(grid));
  });

  it('tells different puzzles apart', () => {
    const forms = new Set(puzzles.map((puzzle) => canonicalForm(puzzle)));
    expect(forms.size).toBe(puzzles.length);
  });

  it('accepts a string or a grid', () => {
    expect(canonicalForm(SAMPLE_PUZZLE.puzzle)).toBe(
      canonicalForm(parsePuzzle(SAMPLE_PUZZLE.puzzle)),
    );
  });
});

describe('disguisePuzzle', () => {
  it('is repeatable for the same seed and different for different seeds', () => {
    const first = disguisePuzzle(SAMPLE_PUZZLE.puzzle, SAMPLE_PUZZLE.solution, 7);
    expect(disguisePuzzle(SAMPLE_PUZZLE.puzzle, SAMPLE_PUZZLE.solution, 7)).toEqual(first);
    const distinct = new Set(
      SEEDS.map(
        (seed) => disguisePuzzle(SAMPLE_PUZZLE.puzzle, SAMPLE_PUZZLE.solution, seed).puzzle,
      ),
    );
    expect(distinct.size).toBe(SEEDS.length);
    expect(distinct.has(SAMPLE_PUZZLE.puzzle)).toBe(false);
  });

  it('changes the solved grid too, so the old solution cannot be recalled', () => {
    for (const seed of SEEDS) {
      const result = disguisePuzzle(SAMPLE_PUZZLE.puzzle, SAMPLE_PUZZLE.solution, seed);
      expect(result.solution).not.toBe(SAMPLE_PUZZLE.solution);
    }
  });

  describe.each(GRADED_PUZZLES)('$difficulty / $hardestTechnique', (entry) => {
    const solution = checkPuzzle(parsePuzzle(entry.puzzle)).solution?.join('') ?? '';

    it('stays a unique puzzle whose solution is the transformed solution', () => {
      for (const seed of SEEDS) {
        const result = disguisePuzzle(entry.puzzle, solution, seed);
        const check = checkPuzzle(parsePuzzle(result.puzzle));
        expect(check.status).toBe('unique');
        expect(check.solution?.join('')).toBe(result.solution);
      }
    });

    it('keeps the same number of givens', () => {
      for (const seed of SEEDS) {
        const result = disguisePuzzle(entry.puzzle, solution, seed);
        expect(parsePuzzle(result.puzzle).filter((d) => d !== 0)).toHaveLength(
          parsePuzzle(entry.puzzle).filter((d) => d !== 0).length,
        );
      }
    });

    it('stays solvable by logic at the same difficulty', () => {
      for (const seed of SEEDS) {
        const result = disguisePuzzle(entry.puzzle, solution, seed);
        const grade = gradePuzzle(result.puzzle);
        expect(grade.solvedByTechniques).toBe(true);
        expect(grade.difficulty).toBe(entry.difficulty);
      }
    });
  });
});
