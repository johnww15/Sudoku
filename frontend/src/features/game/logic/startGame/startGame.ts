import { disguisePuzzle } from '@sudoku/shared';
import type { Difficulty, GameState } from '@sudoku/shared';
import type { PuzzleDto } from '@sudoku/shared/responses';
import type { PuzzlePool } from '../../../persistence/pool/pool';
import { playedPuzzles } from '../../../persistence/records/records';
import type { RecordStore } from '../../../persistence/records/records';
import type { GameStore, SavedGame } from '../../../persistence/saved/saved';

/** A puzzle ready to play, however it was obtained: resumed, fetched, or fetched and disguised. */
export interface LoadedGame {
  id: string;
  number: number;
  /** The puzzle as it will be shown, which for a replay is the disguised form. */
  puzzle: string;
  solution: string;
  /** The disguise seed, or null when the puzzle is shown as stored. */
  seed: number | null;
  /** True when the whole pool has been played and this puzzle is a repeat in disguise. */
  repeatNotice: boolean;
  /** Where to carry on from, when resuming. */
  initialState: GameState | undefined;
  elapsedMs: number;
  mistakes: number;
}

export interface StartedGame {
  game: LoadedGame;
  /** The game in progress that this one takes the place of, still to be abandoned. */
  replaces: SavedGame | null;
}

export interface StartRequest {
  difficulty: Difficulty;
  /** A specific puzzle number, or null for a new one. */
  number: number | null;
  /** A disguise seed from the URL, so reloading a replay shows the same view. */
  seed: number | null;
}

export interface StartDependencies {
  gameStore: GameStore;
  records: RecordStore;
  pool: PuzzlePool;
  fetchNewPuzzle: (difficulty: Difficulty, exclude: string[]) => Promise<PuzzleDto>;
  fetchPuzzleByNumber: (difficulty: Difficulty, number: number) => Promise<PuzzleDto>;
  randomSeed: () => number;
}

/** An unplayed puzzle: pooled if there is one, so that starting does not wait for the network. */
async function newPuzzle(
  difficulty: Difficulty,
  played: string[],
  { pool, fetchNewPuzzle }: StartDependencies,
): Promise<PuzzleDto> {
  const pooled = await pool.list(difficulty);
  let chosen = pooled.find((puzzle) => !played.includes(puzzle.id));
  if (!chosen) {
    try {
      return await fetchNewPuzzle(difficulty, played);
    } catch (error) {
      // With no connection, a puzzle already played is better than none.
      chosen = pooled[0];
      if (!chosen) throw error;
    }
  }
  await pool.remove([chosen.id]);
  return chosen;
}

/**
 * Gets the puzzle to play, in one of three ways:
 *
 * 1. The game in storage, when it is the same puzzle, so a refresh carries on where it left off.
 * 2. A new puzzle for the difficulty, skipping the ones already finished on this device: from the
 *    pool fetched earlier, or else from the server.
 * 3. A specific puzzle by number, for "go to puzzle" and replays.
 *
 * A puzzle that has been played before is shown through a disguise, so it looks new.
 *
 * The only thing this changes is the pool, which the chosen puzzle leaves. A different puzzle
 * replaces the game in progress, but abandoning it is left to the caller, once the new one has
 * arrived: a failed request must leave the old game untouched.
 */
export async function startGame(
  { difficulty, number, seed }: StartRequest,
  deps: StartDependencies,
): Promise<StartedGame> {
  const saved = await deps.gameStore.load();
  const resumable =
    saved !== null &&
    saved.difficulty === difficulty &&
    (number === null || (saved.number === number && saved.seed === seed));
  if (saved && resumable) {
    return {
      game: {
        id: saved.id,
        number: saved.number,
        puzzle: saved.puzzle,
        solution: saved.solution,
        seed: saved.seed,
        repeatNotice: false,
        initialState: saved.state,
        elapsedMs: saved.elapsedMs,
        mistakes: saved.mistakes,
      },
      replaces: null,
    };
  }

  const played = playedPuzzles(await deps.records.list());
  const dto =
    number === null
      ? await newPuzzle(
          difficulty,
          played.filter((entry) => entry.difficulty === difficulty).map((entry) => entry.id),
          deps,
        )
      : await deps.fetchPuzzleByNumber(difficulty, number);

  const repeat = played.some((entry) => entry.id === dto.id);
  const viewSeed = seed ?? (repeat ? deps.randomSeed() : null);
  const view =
    viewSeed === null
      ? { puzzle: dto.givens, solution: dto.solution }
      : disguisePuzzle(dto.givens, dto.solution, viewSeed);
  return {
    game: {
      id: dto.id,
      number: dto.number,
      puzzle: view.puzzle,
      solution: view.solution,
      seed: viewSeed,
      repeatNotice: repeat && seed === null,
      initialState: undefined,
      elapsedMs: 0,
      mistakes: 0,
    },
    replaces: saved,
  };
}
