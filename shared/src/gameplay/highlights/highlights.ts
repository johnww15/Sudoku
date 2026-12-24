import { ALL_UNITS, BOARD_SIZE, CELL_COUNT, boxOf, colOf, rowOf } from '../board/board';
import type { Cell } from '../game/game';

export interface Highlights {
  /** Cells holding the focus digit, excluding the selected cell. */
  sameDigit: ReadonlySet<number>;
  /** Cells sharing a row, column or box with the selected cell. */
  peers: ReadonlySet<number>;
  /** Player-entered cells whose digit repeats in a row, column or box. */
  conflicts: ReadonlySet<number>;
}

const PEERS: readonly (readonly number[])[] = Array.from({ length: CELL_COUNT }, (_, i) =>
  Array.from({ length: CELL_COUNT }, (_, j) => j).filter(
    (j) => j !== i && (rowOf(j) === rowOf(i) || colOf(j) === colOf(i) || boxOf(j) === boxOf(i)),
  ),
);

export function peersOf(index: number): readonly number[] {
  return PEERS[index] ?? [];
}

function conflictingCells(cells: readonly Cell[]): Set<number> {
  const result = new Set<number>();
  for (const unit of ALL_UNITS) {
    const firstSeen = new Map<number, number>();
    for (const index of unit) {
      const value = cells[index]?.value ?? 0;
      if (value === 0) continue;
      const first = firstSeen.get(value);
      if (first === undefined) {
        firstSeen.set(value, index);
      } else {
        result.add(first);
        result.add(index);
      }
    }
  }
  return result;
}

/**
 * Derives what to highlight. The focus digit is `digitOverride` when given
 * (digit-first input), otherwise the digit in the selected cell.
 */
export function getHighlights(
  cells: readonly Cell[],
  selected: number | null,
  digitOverride: number | null = null,
): Highlights {
  const selectedValue = selected === null ? 0 : (cells[selected]?.value ?? 0);
  const digit = digitOverride ?? (selectedValue === 0 ? null : selectedValue);

  const sameDigit = new Set<number>();
  if (digit !== null) {
    cells.forEach((cell, index) => {
      if (cell.value === digit && index !== selected) sameDigit.add(index);
    });
  }

  const peers = new Set<number>(selected === null ? [] : peersOf(selected));

  const conflicts = new Set<number>();
  for (const index of conflictingCells(cells)) {
    if (!cells[index]?.given) conflicts.add(index);
  }

  return { sameDigit, peers, conflicts };
}

/** How many of each digit 1-9 are still to be placed; index 0 is digit 1. Never negative. */
export function remainingByDigit(cells: readonly Cell[]): number[] {
  const remaining = new Array<number>(BOARD_SIZE).fill(BOARD_SIZE);
  for (const { value } of cells) {
    if (value >= 1 && value <= BOARD_SIZE) {
      remaining[value - 1] = Math.max(0, (remaining[value - 1] ?? 0) - 1);
    }
  }
  return remaining;
}
