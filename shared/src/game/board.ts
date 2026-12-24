export const BOARD_SIZE = 9;
export const BOX_SIZE = 3;
export const CELL_COUNT = BOARD_SIZE * BOARD_SIZE;

export const rowOf = (index: number): number => Math.floor(index / BOARD_SIZE);
export const colOf = (index: number): number => index % BOARD_SIZE;
export const boxOf = (index: number): number =>
  Math.floor(rowOf(index) / BOX_SIZE) * BOX_SIZE + Math.floor(colOf(index) / BOX_SIZE);
export const cellIndex = (row: number, col: number): number => row * BOARD_SIZE + col;

function range(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i);
}

const allIndices = range(CELL_COUNT);

export const ROWS: readonly (readonly number[])[] = range(BOARD_SIZE).map((r) =>
  allIndices.filter((i) => rowOf(i) === r),
);
export const COLS: readonly (readonly number[])[] = range(BOARD_SIZE).map((c) =>
  allIndices.filter((i) => colOf(i) === c),
);
export const BOXES: readonly (readonly number[])[] = range(BOARD_SIZE).map((b) =>
  allIndices.filter((i) => boxOf(i) === b),
);
export const ALL_UNITS: readonly (readonly number[])[] = [...ROWS, ...COLS, ...BOXES];

/** Parses an 81-character puzzle string where `0` or `.` marks an empty cell. */
export function parsePuzzle(text: string): number[] {
  if (!/^[0-9.]{81}$/.test(text)) {
    throw new Error('A puzzle must be exactly 81 characters of 0-9 or "."');
  }
  return Array.from(text, (ch) => (ch === '.' ? 0 : Number(ch)));
}

/** Formats a grid as an 81-character puzzle string, writing empty cells as `0`. */
export function formatPuzzle(cells: readonly number[]): string {
  return cells.map((value) => String(value)).join('');
}
