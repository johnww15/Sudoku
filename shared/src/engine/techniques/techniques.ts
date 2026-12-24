import { ALL_UNITS, BOXES, COLS, ROWS, boxOf, colOf, rowOf } from '../../gameplay/board/board';
import { PEERS, bitOf, combinations, digitsOf, popcount, sees } from '../bits';
import { DIGITS, candidatesOf, cellValue } from '../state';
import type { BoardState, Elimination, Step, TechniqueName } from '../state';

/** A technique looks for one deduction on the board and returns it without applying it. */
export type Technique = (state: BoardState) => Step | null;

const has = (state: BoardState, cell: number, digit: number): boolean =>
  (candidatesOf(state, cell) & bitOf(digit)) !== 0;

function makeStep(
  technique: TechniqueName,
  parts: Partial<Pick<Step, 'placements' | 'eliminations' | 'cells' | 'digits'>>,
): Step {
  return { technique, placements: [], eliminations: [], cells: [], digits: [], ...parts };
}

export const nakedSingle: Technique = (state) => {
  for (let cell = 0; cell < state.cands.length; cell++) {
    const mask = candidatesOf(state, cell);
    if (mask !== 0 && popcount(mask) === 1) {
      const digit = digitsOf(mask)[0] ?? 0;
      return makeStep('nakedSingle', {
        placements: [{ cell, digit }],
        cells: [cell],
        digits: [digit],
      });
    }
  }
  return null;
};

export const hiddenSingle: Technique = (state) => {
  for (const unit of ALL_UNITS) {
    for (const digit of DIGITS) {
      const spots = unit.filter((cell) => has(state, cell, digit));
      if (spots.length === 1) {
        const cell = spots[0] ?? 0;
        return makeStep('hiddenSingle', {
          placements: [{ cell, digit }],
          cells: [cell],
          digits: [digit],
        });
      }
    }
  }
  return null;
};

/** `size` cells in a unit whose candidates together hold only `size` digits. */
function nakedSubset(name: TechniqueName, size: number): Technique {
  return (state) => {
    for (const unit of ALL_UNITS) {
      const pool = unit.filter((cell) => {
        const count = popcount(candidatesOf(state, cell));
        return count >= 2 && count <= size;
      });
      for (const group of combinations(pool, size)) {
        const union = group.reduce((mask, cell) => mask | candidatesOf(state, cell), 0);
        if (popcount(union) !== size) continue;
        const eliminations: Elimination[] = [];
        for (const cell of unit) {
          if (group.includes(cell)) continue;
          for (const digit of digitsOf(union)) {
            if (has(state, cell, digit)) eliminations.push({ cell, digit });
          }
        }
        if (eliminations.length > 0) {
          return makeStep(name, { eliminations, cells: group, digits: digitsOf(union) });
        }
      }
    }
    return null;
  };
}

/** `size` digits in a unit that fit only in the same `size` cells. */
function hiddenSubset(name: TechniqueName, size: number): Technique {
  return (state) => {
    for (const unit of ALL_UNITS) {
      const spotsByDigit = new Map<number, number[]>();
      for (const digit of DIGITS) {
        const spots = unit.filter((cell) => has(state, cell, digit));
        if (spots.length >= 2 && spots.length <= size) spotsByDigit.set(digit, spots);
      }
      for (const group of combinations([...spotsByDigit.keys()], size)) {
        const cells = [...new Set(group.flatMap((digit) => spotsByDigit.get(digit) ?? []))];
        if (cells.length !== size) continue;
        const keep = group.reduce((mask, digit) => mask | bitOf(digit), 0);
        const eliminations: Elimination[] = [];
        for (const cell of cells) {
          for (const digit of digitsOf(candidatesOf(state, cell) & ~keep)) {
            eliminations.push({ cell, digit });
          }
        }
        if (eliminations.length > 0) return makeStep(name, { eliminations, cells, digits: group });
      }
    }
    return null;
  };
}

export const nakedPair = nakedSubset('nakedPair', 2);
export const nakedTriple = nakedSubset('nakedTriple', 3);
export const hiddenPair = hiddenSubset('hiddenPair', 2);
export const hiddenTriple = hiddenSubset('hiddenTriple', 3);

/** A digit confined to one row or column inside a box cannot appear elsewhere on that line. */
export const pointingPair: Technique = (state) => {
  for (const box of BOXES) {
    for (const digit of DIGITS) {
      const spots = box.filter((cell) => has(state, cell, digit));
      const first = spots[0];
      if (spots.length < 2 || first === undefined) continue;
      const lines: (readonly number[] | undefined)[] = [
        spots.every((cell) => rowOf(cell) === rowOf(first)) ? ROWS[rowOf(first)] : undefined,
        spots.every((cell) => colOf(cell) === colOf(first)) ? COLS[colOf(first)] : undefined,
      ];
      for (const line of lines) {
        if (!line) continue;
        const eliminations = line
          .filter((cell) => !spots.includes(cell) && has(state, cell, digit))
          .map((cell) => ({ cell, digit }));
        if (eliminations.length > 0) {
          return makeStep('pointingPair', { eliminations, cells: spots, digits: [digit] });
        }
      }
    }
  }
  return null;
};

/** A digit confined to one box inside a row or column cannot appear elsewhere in that box. */
export const boxLineReduction: Technique = (state) => {
  for (const line of [...ROWS, ...COLS]) {
    for (const digit of DIGITS) {
      const spots = line.filter((cell) => has(state, cell, digit));
      const first = spots[0];
      if (spots.length < 2 || first === undefined) continue;
      const box = boxOf(first);
      if (!spots.every((cell) => boxOf(cell) === box)) continue;
      const eliminations = (BOXES[box] ?? [])
        .filter((cell) => !spots.includes(cell) && has(state, cell, digit))
        .map((cell) => ({ cell, digit }));
      if (eliminations.length > 0) {
        return makeStep('boxLineReduction', { eliminations, cells: spots, digits: [digit] });
      }
    }
  }
  return null;
};

/** X-Wing (size 2) and Swordfish (size 3): a digit confined to `size` crossing lines. */
function fish(name: TechniqueName, size: number): Technique {
  const orientations = [
    { bases: ROWS, baseOf: rowOf, coverOf: colOf, covers: COLS },
    { bases: COLS, baseOf: colOf, coverOf: rowOf, covers: ROWS },
  ];
  return (state) => {
    for (const { bases, baseOf, coverOf, covers } of orientations) {
      for (const digit of DIGITS) {
        const lines: { index: number; mask: number; cells: number[] }[] = [];
        bases.forEach((line, index) => {
          const cells = line.filter((cell) => has(state, cell, digit));
          const mask = cells.reduce((m, cell) => m | (1 << coverOf(cell)), 0);
          if (cells.length >= 2 && cells.length <= size) lines.push({ index, mask, cells });
        });
        for (const group of combinations(lines, size)) {
          const union = group.reduce((mask, line) => mask | line.mask, 0);
          if (popcount(union) !== size) continue;
          const baseIndexes = group.map((line) => line.index);
          const eliminations: Elimination[] = [];
          for (let cover = 0; cover < 9; cover++) {
            if ((union & (1 << cover)) === 0) continue;
            for (const cell of covers[cover] ?? []) {
              if (!baseIndexes.includes(baseOf(cell)) && has(state, cell, digit)) {
                eliminations.push({ cell, digit });
              }
            }
          }
          if (eliminations.length > 0) {
            return makeStep(name, {
              eliminations,
              cells: group.flatMap((line) => line.cells),
              digits: [digit],
            });
          }
        }
      }
    }
    return null;
  };
}

export const xWing = fish('xWing', 2);
export const swordfish = fish('swordfish', 3);

/** A pivot {x,y} with pincers {x,z} and {y,z}: any cell seeing both pincers cannot be z. */
export const xyWing: Technique = (state) => {
  for (let pivot = 0; pivot < state.cands.length; pivot++) {
    const pivotMask = candidatesOf(state, pivot);
    if (popcount(pivotMask) !== 2) continue;
    const [x = 0, y = 0] = digitsOf(pivotMask);
    const peers = (PEERS[pivot] ?? []).filter((cell) => cellValue(state, cell) === 0);
    for (const a of peers) {
      const aMask = candidatesOf(state, a);
      if (popcount(aMask) !== 2 || !has(state, a, x) || has(state, a, y)) continue;
      const z = digitsOf(aMask & ~bitOf(x))[0] ?? 0;
      const wantedB = bitOf(y) | bitOf(z);
      for (const b of peers) {
        if (b === a || candidatesOf(state, b) !== wantedB) continue;
        const eliminations: Elimination[] = [];
        for (let cell = 0; cell < state.cands.length; cell++) {
          if (cell === a || cell === b || cell === pivot) continue;
          if (has(state, cell, z) && sees(cell, a) && sees(cell, b)) {
            eliminations.push({ cell, digit: z });
          }
        }
        if (eliminations.length > 0) {
          return makeStep('xyWing', { eliminations, cells: [pivot, a, b], digits: [x, y, z] });
        }
      }
    }
  }
  return null;
};
