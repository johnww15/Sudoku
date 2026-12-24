import { describe, expect, it } from 'vitest';
import { boxOf, colOf, rowOf } from '../../gameplay/board/board';
import { applyStep, createState } from '../state';
import type { Step } from '../state';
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
} from './techniques';
import { at, blankState, removeDigit, withCandidates } from '../../testing/test-helpers';

const eliminated = (step: Step | null): string[] =>
  (step?.eliminations ?? []).map(({ cell, digit }) => `${rowOf(cell)}${colOf(cell)}:${digit}`);

describe('nakedSingle', () => {
  it('places the only candidate of a cell', () => {
    const state = withCandidates(blankState(), [4, 4, 7]);
    const step = nakedSingle(state);
    expect(step?.technique).toBe('nakedSingle');
    expect(step?.placements).toEqual([{ cell: at(4, 4), digit: 7 }]);
  });

  it('finds nothing when every cell has several candidates', () => {
    expect(nakedSingle(blankState())).toBeNull();
  });
});

describe('hiddenSingle', () => {
  it('places a digit that fits only one cell of a unit', () => {
    const state = blankState();
    // In row 0, only column 3 can hold a 5.
    removeDigit(state, 5, (cell) => rowOf(cell) === 0 && colOf(cell) !== 3);
    const step = hiddenSingle(state);
    expect(step?.placements).toEqual([{ cell: at(0, 3), digit: 5 }]);
  });

  it('finds nothing on a blank board', () => {
    expect(hiddenSingle(blankState())).toBeNull();
  });
});

describe('nakedPair', () => {
  it('removes the pair digits from the rest of the unit', () => {
    const state = withCandidates(blankState(), [0, 0, 1, 2], [0, 1, 1, 2], [0, 2, 1, 2, 3]);
    const step = nakedPair(state);
    expect(step?.technique).toBe('nakedPair');
    expect(step?.cells).toEqual([at(0, 0), at(0, 1)]);
    expect(eliminated(step)).toContain('02:1');
    expect(eliminated(step)).toContain('02:2');
    expect(eliminated(step)).not.toContain('00:1');
  });

  it('ignores a pair that removes nothing', () => {
    const state = blankState();
    for (let cell = 0; cell < 81; cell++) {
      if (rowOf(cell) === 0 || colOf(cell) === 0 || boxOf(cell) === 0) {
        state.cands[cell] = 0b111111100; // digits 3-9 everywhere in these units
      }
    }
    withCandidates(state, [0, 0, 1, 2], [0, 1, 1, 2]);
    expect(nakedPair(state)).toBeNull();
  });
});

describe('nakedTriple', () => {
  it('removes the triple digits from the rest of the unit', () => {
    const state = withCandidates(
      blankState(),
      [0, 0, 1, 2],
      [0, 1, 2, 3],
      [0, 2, 1, 3],
      [0, 3, 1, 2, 3, 4],
    );
    const step = nakedTriple(state);
    expect(step?.technique).toBe('nakedTriple');
    expect(step?.cells).toEqual([at(0, 0), at(0, 1), at(0, 2)]);
    expect(eliminated(step)).toContain('03:1');
    expect(eliminated(step)).toContain('03:2');
    expect(eliminated(step)).toContain('03:3');
    expect(eliminated(step)).not.toContain('03:4');
  });
});

describe('hiddenPair', () => {
  it('strips other candidates from the two cells that alone can hold a pair of digits', () => {
    const state = blankState();
    // In row 0, digits 1 and 2 fit only columns 0 and 1.
    removeDigit(state, 1, (cell) => rowOf(cell) === 0 && colOf(cell) > 1);
    removeDigit(state, 2, (cell) => rowOf(cell) === 0 && colOf(cell) > 1);
    const step = hiddenPair(state);
    expect(step?.technique).toBe('hiddenPair');
    expect(step?.digits).toEqual([1, 2]);
    expect(eliminated(step)).toContain('00:3');
    expect(eliminated(step)).toContain('01:9');
    expect(eliminated(step)).not.toContain('00:1');
  });
});

describe('hiddenTriple', () => {
  it('strips other candidates from the three cells that alone can hold three digits', () => {
    const state = blankState();
    for (const digit of [1, 2, 3]) {
      removeDigit(state, digit, (cell) => rowOf(cell) === 0 && colOf(cell) > 2);
    }
    const step = hiddenTriple(state);
    expect(step?.technique).toBe('hiddenTriple');
    expect(step?.digits).toEqual([1, 2, 3]);
    expect(eliminated(step)).toContain('00:4');
    expect(eliminated(step)).not.toContain('00:2');
  });
});

describe('pointingPair', () => {
  it('clears a digit from the rest of a row when it is confined to that row inside a box', () => {
    const state = blankState();
    // In box 0, digit 4 only fits row 0.
    removeDigit(state, 4, (cell) => boxOf(cell) === 0 && rowOf(cell) !== 0);
    const step = pointingPair(state);
    expect(step?.technique).toBe('pointingPair');
    expect(eliminated(step)).toContain('03:4');
    expect(eliminated(step)).toContain('08:4');
    expect(eliminated(step)).not.toContain('00:4');
    expect(eliminated(step)).not.toContain('13:4');
  });
});

describe('boxLineReduction', () => {
  it('clears a digit from the rest of a box when it is confined to that box inside a row', () => {
    const state = blankState();
    // In row 0, digit 6 only fits columns 0 to 2 (box 0).
    removeDigit(state, 6, (cell) => rowOf(cell) === 0 && colOf(cell) > 2);
    const step = boxLineReduction(state);
    expect(step?.technique).toBe('boxLineReduction');
    expect(eliminated(step)).toContain('10:6');
    expect(eliminated(step)).toContain('22:6');
    expect(eliminated(step)).not.toContain('00:6');
  });
});

describe('xWing', () => {
  it('removes a digit from the columns of a two-row fish', () => {
    const state = blankState();
    // Digit 7 appears only in columns 1 and 5 in rows 2 and 6.
    removeDigit(state, 7, (cell) => [2, 6].includes(rowOf(cell)) && ![1, 5].includes(colOf(cell)));
    // Rows 0-1, 3-5 and 7-8 still hold 7 in columns 1 and 5 for the fish to clear.
    const step = xWing(state);
    expect(step?.technique).toBe('xWing');
    expect(eliminated(step)).toContain('01:7');
    expect(eliminated(step)).toContain('85:7');
    expect(eliminated(step)).not.toContain('21:7');
    expect(eliminated(step)).not.toContain('65:7');
  });
});

describe('swordfish', () => {
  it('removes a digit from the columns of a three-row fish', () => {
    const state = blankState();
    // Digit 3 appears only in columns 0, 4 and 8 in rows 1, 4 and 7.
    removeDigit(
      state,
      3,
      (cell) => [1, 4, 7].includes(rowOf(cell)) && ![0, 4, 8].includes(colOf(cell)),
    );
    const step = swordfish(state);
    expect(step?.technique).toBe('swordfish');
    expect(eliminated(step)).toContain('00:3');
    expect(eliminated(step)).toContain('88:3');
    expect(eliminated(step)).not.toContain('10:3');
    expect(eliminated(step)).not.toContain('44:3');
  });
});

describe('xyWing', () => {
  it('removes the shared digit from cells that see both pincers', () => {
    // Pivot (0,0) {1,2}; pincer A (0,4) {1,3} sees it along row 0; pincer B (4,0) {2,3} along column 0.
    const state = withCandidates(blankState(), [0, 0, 1, 2], [0, 4, 1, 3], [4, 0, 2, 3]);
    const step = xyWing(state);
    expect(step?.technique).toBe('xyWing');
    expect(step?.digits).toEqual([1, 2, 3]);
    // (4,4) sees (0,4) down column 4 and (4,0) along row 4, so it cannot be 3.
    expect(eliminated(step)).toEqual(['44:3']);
  });
});

describe('applyStep', () => {
  it('places a digit and removes it from the candidates of its peers', () => {
    const state = createState(new Array<number>(81).fill(0));
    applyStep(state, {
      technique: 'nakedSingle',
      placements: [{ cell: at(0, 0), digit: 5 }],
      eliminations: [],
      cells: [],
      digits: [],
    });
    expect(state.grid[at(0, 0)]).toBe(5);
    expect(state.cands[at(0, 0)]).toBe(0);
    expect((state.cands[at(0, 8)] ?? 0) & 0b10000).toBe(0);
    expect((state.cands[at(8, 0)] ?? 0) & 0b10000).toBe(0);
    expect((state.cands[at(1, 1)] ?? 0) & 0b10000).toBe(0);
    expect((state.cands[at(4, 4)] ?? 0) & 0b10000).not.toBe(0);
  });
});
