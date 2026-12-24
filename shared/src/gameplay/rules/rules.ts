import { ALL_UNITS, CELL_COUNT } from '../board/board';

/** True when every cell is filled and every row, column and box holds 1-9 exactly once. */
export function isSolved(values: readonly number[]): boolean {
  if (values.length !== CELL_COUNT) return false;
  return ALL_UNITS.every((unit) => {
    let seen = 0;
    for (const index of unit) {
      const value = values[index];
      if (value === undefined || !Number.isInteger(value) || value < 1 || value > 9) return false;
      const bit = 1 << value;
      if (seen & bit) return false;
      seen |= bit;
    }
    return true;
  });
}
