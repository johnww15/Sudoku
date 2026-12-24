import { ALL_UNITS, CELL_COUNT } from '../gameplay/board/board';

/** Candidate sets are 9-bit masks: bit `d - 1` is set when digit `d` is possible. */
export const FULL_MASK = 0x1ff;

export const bitOf = (digit: number): number => 1 << (digit - 1);

export function maskOf(...digits: number[]): number {
  return digits.reduce((mask, digit) => mask | bitOf(digit), 0);
}

export function popcount(mask: number): number {
  let count = 0;
  for (let rest = mask; rest !== 0; rest &= rest - 1) count++;
  return count;
}

export function digitsOf(mask: number): number[] {
  const digits: number[] = [];
  for (let digit = 1; digit <= 9; digit++) {
    if ((mask & bitOf(digit)) !== 0) digits.push(digit);
  }
  return digits;
}

/** Cells that share a row, column or box with each cell. */
export const PEERS: readonly (readonly number[])[] = Array.from(
  { length: CELL_COUNT },
  (_, cell) => {
    const peers = new Set<number>();
    for (const unit of ALL_UNITS) {
      if (!unit.includes(cell)) continue;
      for (const other of unit) if (other !== cell) peers.add(other);
    }
    return [...peers];
  },
);

const SEES: readonly Set<number>[] = PEERS.map((peers) => new Set(peers));

export function sees(a: number, b: number): boolean {
  return SEES[a]?.has(b) ?? false;
}

/** All size-`k` combinations of `items`, in order. */
export function combinations<T>(items: readonly T[], k: number): T[][] {
  const result: T[][] = [];
  const current: T[] = [];
  const walk = (start: number): void => {
    if (current.length === k) {
      result.push([...current]);
      return;
    }
    for (let i = start; i < items.length; i++) {
      current.push(items[i] as T);
      walk(i + 1);
      current.pop();
    }
  };
  walk(0);
  return result;
}
