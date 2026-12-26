import type { Difficulty } from '@sudoku/shared';
import { puzzlesResponseSchema } from '@sudoku/shared/responses';
import type { PuzzleDto } from '@sudoku/shared/responses';
import { get, update } from 'idb-keyval';
import { createContext, useContext } from 'react';

/** The most puzzles kept for one difficulty. */
export const POOL_SIZE = 8;

/** Puzzles fetched ahead of time, so a new game can start with no connection. */
export interface PuzzlePool {
  list(difficulty: Difficulty): Promise<PuzzleDto[]>;
  /** False when the device would not store them (it is full, or storage is unavailable). */
  add(puzzles: readonly PuzzleDto[]): Promise<boolean>;
  remove(ids: readonly string[]): Promise<void>;
}

const KEY = 'puzzle-pool';

/** A stored pool that cannot be read is thrown away: it can always be fetched again. */
function readable(stored: unknown): PuzzleDto[] {
  const parsed = puzzlesResponseSchema.safeParse({ puzzles: stored });
  return parsed.success ? parsed.data.puzzles : [];
}

/** `pool` with `added` at the end, each difficulty keeping only its newest `POOL_SIZE`. */
export function withPuzzles(pool: readonly PuzzleDto[], added: readonly PuzzleDto[]): PuzzleDto[] {
  const byId = new Map([...pool, ...added].map((puzzle) => [puzzle.id, puzzle]));
  const all = [...byId.values()];
  return all.filter(
    (puzzle, index) =>
      all.slice(index + 1).filter((later) => later.difficulty === puzzle.difficulty).length <
      POOL_SIZE,
  );
}

const without = (pool: readonly PuzzleDto[], ids: readonly string[]) =>
  pool.filter((puzzle) => !ids.includes(puzzle.id));

export function createMemoryPuzzlePool(initial: readonly PuzzleDto[] = []): PuzzlePool {
  let items = [...initial];
  return {
    list: (difficulty) =>
      Promise.resolve(items.filter((puzzle) => puzzle.difficulty === difficulty)),
    add(puzzles) {
      items = withPuzzles(items, puzzles);
      return Promise.resolve(true);
    },
    remove(ids) {
      items = without(items, ids);
      return Promise.resolve();
    },
  };
}

export function createIndexedDbPuzzlePool(): PuzzlePool {
  // Used as it is where IndexedDB is unavailable or full.
  let memory: PuzzleDto[] = [];
  /** Each change reads and writes in one transaction, so two cannot undo each other. */
  const change = async (next: (pool: PuzzleDto[]) => PuzzleDto[]) => {
    memory = next(memory);
    try {
      await update<unknown>(KEY, (stored) => next(readable(stored)));
      return true;
    } catch {
      return false;
    }
  };
  return {
    async list(difficulty) {
      try {
        memory = readable(await get<unknown>(KEY));
      } catch {
        // storage unavailable; use what we have in memory
      }
      return memory.filter((puzzle) => puzzle.difficulty === difficulty);
    },
    add: (puzzles) => change((pool) => withPuzzles(pool, puzzles)),
    async remove(ids) {
      await change((pool) => without(pool, ids));
    },
  };
}

export const PuzzlePoolContext = createContext<PuzzlePool>(createIndexedDbPuzzlePool());

export function usePuzzlePool(): PuzzlePool {
  return useContext(PuzzlePoolContext);
}
