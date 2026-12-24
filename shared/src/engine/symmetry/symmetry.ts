import { BOARD_SIZE, CELL_COUNT, formatPuzzle, parsePuzzle } from '../../gameplay/board/board';

/**
 * A grid transformation, stored as the source cell for every position:
 * `result[i] = grid[map[i]]`. Moving cells around never changes whether a Sudoku has a unique
 * solution or which techniques it needs, and neither does renaming the digits.
 */
export type CellMap = readonly number[];

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

const IDENTITY: CellMap = range(CELL_COUNT);

/** Builds a map from a row order, a column order and an optional transpose. */
function mapFrom(rows: readonly number[], cols: readonly number[], transpose: boolean): CellMap {
  return range(CELL_COUNT).map((cell) => {
    const row = rows[Math.floor(cell / BOARD_SIZE)] ?? 0;
    const col = cols[cell % BOARD_SIZE] ?? 0;
    return transpose ? col * BOARD_SIZE + row : row * BOARD_SIZE + col;
  });
}

/** Applies `first`, then `second`. */
function compose(first: CellMap, second: CellMap): CellMap {
  return second.map((source) => first[source] ?? 0);
}

/** Moves cells according to `map`. */
export function applyCellMap(grid: readonly number[], map: CellMap): number[] {
  return map.map((source) => grid[source] ?? 0);
}

const NATURAL = range(BOARD_SIZE);
// Row orders: swap or rotate the three bands, or reverse the rows inside every band.
const BAND_SWAP = [3, 4, 5, 0, 1, 2, 6, 7, 8];
const BAND_ROTATE = [3, 4, 5, 6, 7, 8, 0, 1, 2];
const REVERSE_WITHIN = [2, 1, 0, 5, 4, 3, 8, 7, 6];

/**
 * Every transformation made by transposing, permuting bands or stacks, and reversing the lines
 * inside every band or stack: 288 in all. This is a group (closed under composition), so the
 * smallest relabelled form over all of them is the same for any two puzzles related by them.
 */
export const SYMMETRY_GROUP: readonly CellMap[] = (() => {
  const generators: CellMap[] = [
    mapFrom(NATURAL, NATURAL, true),
    mapFrom(BAND_SWAP, NATURAL, false),
    mapFrom(BAND_ROTATE, NATURAL, false),
    mapFrom(NATURAL, BAND_SWAP, false),
    mapFrom(NATURAL, BAND_ROTATE, false),
    mapFrom(REVERSE_WITHIN, NATURAL, false),
    mapFrom(NATURAL, REVERSE_WITHIN, false),
  ];
  const seen = new Map<string, CellMap>([[IDENTITY.join(','), IDENTITY]]);
  let frontier: CellMap[] = [IDENTITY];
  while (frontier.length > 0) {
    const next: CellMap[] = [];
    for (const element of frontier) {
      for (const generator of generators) {
        const product = compose(element, generator);
        const key = product.join(',');
        if (!seen.has(key)) {
          seen.set(key, product);
          next.push(product);
        }
      }
    }
    frontier = next;
  }
  return [...seen.values()];
})();

/** Renames digits in order of first appearance so that any digit relabelling gives the same text. */
function relabel(grid: readonly number[]): string {
  const names = new Map<number, number>();
  let text = '';
  for (const digit of grid) {
    if (digit === 0) {
      text += '0';
      continue;
    }
    let name = names.get(digit);
    if (name === undefined) {
      name = names.size + 1;
      names.set(digit, name);
    }
    text += String(name);
  }
  return text;
}

/**
 * A form shared by every puzzle that differs only by relabelling digits, rotating or reflecting
 * the grid, permuting bands or stacks, or reversing the lines inside them. Used to stop
 * near-duplicates entering the puzzle pool.
 *
 * Not covered: swapping just two rows inside a band (or two columns inside a stack). Those puzzles
 * count as different, which is harmless for de-duplication because random generation does not
 * produce them.
 */
export function canonicalForm(puzzle: string | readonly number[]): string {
  const grid = typeof puzzle === 'string' ? parsePuzzle(puzzle) : puzzle;
  let best = '';
  for (const map of SYMMETRY_GROUP) {
    const candidate = relabel(applyCellMap(grid, map));
    if (best === '' || candidate < best) best = candidate;
  }
  return best;
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(items: readonly number[], random: () => number): number[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] ?? 0, copy[i] ?? 0];
  }
  return copy;
}

/** A random row or column order: bands in any order, and rows in any order inside each band. */
function randomLineOrder(random: () => number): number[] {
  return shuffled([0, 1, 2], random).flatMap((band) =>
    shuffled([0, 1, 2], random).map((offset) => band * 3 + offset),
  );
}

export interface DisguisedPuzzle {
  puzzle: string;
  solution: string;
}

/**
 * Re-skins a puzzle for a replay: random digit relabelling, transposing, and reordering of bands,
 * stacks and the rows and columns inside them. The same seed always gives the same result. The
 * result has exactly one solution (the returned `solution`) and needs the same kinds of
 * techniques, but it looks different and its solved grid cannot be recalled from the first play.
 */
export function disguisePuzzle(puzzle: string, solution: string, seed: number): DisguisedPuzzle {
  const random = seededRandom(seed);
  const map = mapFrom(randomLineOrder(random), randomLineOrder(random), random() < 0.5);
  const digits = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9], random);
  const rename = (grid: readonly number[]): string =>
    formatPuzzle(
      applyCellMap(grid, map).map((digit) => (digit === 0 ? 0 : (digits[digit - 1] ?? 0))),
    );
  return { puzzle: rename(parsePuzzle(puzzle)), solution: rename(parsePuzzle(solution)) };
}
