import { DIFFICULTY_ORDER } from '@sudoku/shared';
import type { Difficulty } from '@sudoku/shared';
import type { PuzzleDto } from '@sudoku/shared/responses';
import { POOL_SIZE } from '../../../persistence/pool/pool';
import type { PuzzlePool } from '../../../persistence/pool/pool';
import { playedPuzzles } from '../../../persistence/records/records';
import type { RecordStore } from '../../../persistence/records/records';
import type { GameStore } from '../../../persistence/saved/saved';

/** A difficulty is topped up once it holds fewer unplayed puzzles than this. */
export const POOL_LOW = 5;

export interface RefillDependencies {
  pool: PuzzlePool;
  records: RecordStore;
  gameStore: GameStore;
  fetchPuzzles: (difficulty: Difficulty, count: number, exclude: string[]) => Promise<PuzzleDto[]>;
}

/**
 * Tops up every difficulty that is running low. Returns false when the device would not store what
 * was fetched.
 */
export async function refillPool({
  pool,
  records,
  gameStore,
  fetchPuzzles,
}: RefillDependencies): Promise<boolean> {
  const played = playedPuzzles(await records.list());
  const current = (await gameStore.load())?.id;
  let stored = true;
  for (const difficulty of DIFFICULTY_ORDER) {
    const seen = played.filter((entry) => entry.difficulty === difficulty).map((entry) => entry.id);
    if (current !== undefined) seen.push(current);
    const pooled = await pool.list(difficulty);
    const unseen = pooled.filter((puzzle) => !seen.includes(puzzle.id)).map((puzzle) => puzzle.id);
    if (unseen.length >= POOL_LOW) continue;

    const fetched = await fetchPuzzles(difficulty, POOL_SIZE - unseen.length, [...seen, ...unseen]);
    // Only now that there is something to put in their place: until then even a played puzzle is
    // better than none.
    await pool.remove(
      pooled.filter((puzzle) => !unseen.includes(puzzle.id)).map((puzzle) => puzzle.id),
    );
    stored = (await pool.add(fetched)) && stored;
  }
  return stored;
}
