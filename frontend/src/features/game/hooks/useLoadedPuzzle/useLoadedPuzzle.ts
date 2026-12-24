import { disguisePuzzle } from '@sudoku/shared';
import type { Difficulty, GameState } from '@sudoku/shared';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'react-router';
import { fetchNewPuzzle, fetchPuzzleByNumber } from '../../../../api/api';
import { useAchievements } from '../../../achievements/AchievementsContext';
import { abandonSavedGame } from '../../../persistence/abandonGame/abandonGame';
import { playedPuzzles, useRecordStore } from '../../../persistence/records/records';
import { useGameStore } from '../../../persistence/saved/saved';
import { randomSeed } from '../../levels';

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

export interface PuzzleRequest {
  difficulty: Difficulty | null;
  /** A specific puzzle number, or null for a new one. */
  number: number | null;
  /** A disguise seed from the URL, so reloading a replay shows the same view. */
  seed: number | null;
}

/**
 * Gets the puzzle for the Play screen, in one of three ways:
 *
 * 1. The game in storage, when it is the same puzzle, so a refresh carries on where it left off.
 * 2. A new puzzle for the difficulty, skipping the ones already finished on this device.
 * 3. A specific puzzle by number, for "go to puzzle" and replays.
 *
 * A puzzle that has been played before is shown through a disguise, so it looks new. Switching to
 * a different puzzle abandons the game in progress, but only once the new one has arrived: a failed
 * request must leave the old game untouched.
 */
export function useLoadedPuzzle({ difficulty, number, seed }: PuzzleRequest) {
  const location = useLocation();
  const gameStore = useGameStore();
  const records = useRecordStore();
  const achievements = useAchievements();

  return useQuery({
    // location.key makes every visit, including "New game" on the same URL, a fresh request.
    queryKey: ['puzzle', location.key, difficulty, number, seed],
    enabled: difficulty !== null,
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
    queryFn: async (): Promise<LoadedGame> => {
      const level = difficulty as Difficulty;
      const saved = await gameStore.load();
      const resumable =
        saved !== null &&
        saved.difficulty === level &&
        (number === null || (saved.number === number && saved.seed === seed));
      if (saved && resumable) {
        return {
          id: saved.id,
          number: saved.number,
          puzzle: saved.puzzle,
          solution: saved.solution,
          seed: saved.seed,
          repeatNotice: false,
          initialState: saved.state,
          elapsedMs: saved.elapsedMs,
          mistakes: saved.mistakes,
        };
      }

      const played = playedPuzzles(await records.list());
      const dto =
        number === null
          ? await fetchNewPuzzle(
              level,
              played.filter((entry) => entry.difficulty === level).map((entry) => entry.id),
            )
          : await fetchPuzzleByNumber(level, number);

      if (saved) await abandonSavedGame(saved, { records, gameStore, achievements });

      const repeat = played.some((entry) => entry.id === dto.id);
      const viewSeed = seed ?? (repeat ? randomSeed() : null);
      const view =
        viewSeed === null
          ? { puzzle: dto.givens, solution: dto.solution }
          : disguisePuzzle(dto.givens, dto.solution, viewSeed);
      return {
        id: dto.id,
        number: dto.number,
        puzzle: view.puzzle,
        solution: view.solution,
        seed: viewSeed,
        repeatNotice: repeat && seed === null,
        initialState: undefined,
        elapsedMs: 0,
        mistakes: 0,
      };
    },
  });
}
