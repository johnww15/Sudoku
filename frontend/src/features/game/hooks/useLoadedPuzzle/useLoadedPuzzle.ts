import type { Difficulty } from '@sudoku/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { fetchNewPuzzle, fetchPuzzleByNumber } from '../../../../api/api';
import { reportFailure } from '../../../../logic/reportFailure/reportFailure';
import { useAchievements } from '../../../achievements/AchievementsContext';
import { abandonSavedGame } from '../../logic/abandonGame/abandonGame';
import { usePuzzlePool } from '../../../persistence/pool/pool';
import { useRecordStore } from '../../../persistence/records/records';
import { useGameStore } from '../../../persistence/saved/saved';
import { randomSeed } from '../../levels';
import { startGame } from '../../logic/startGame/startGame';
import type { StartedGame } from '../../logic/startGame/startGame';

export interface PuzzleRequest {
  difficulty: Difficulty | null;
  /** A specific puzzle number, or null for a new one. */
  number: number | null;
  /** A disguise seed from the URL, so reloading a replay shows the same view. */
  seed: number | null;
}

/**
 * Gets the puzzle for the Play screen through `startGame`. When it replaces a game in progress,
 * that game is abandoned first and the new one is only handed over afterwards, so that saving the
 * new game cannot be undone by clearing the old one.
 */
export function useLoadedPuzzle({ difficulty, number, seed }: PuzzleRequest) {
  const location = useLocation();
  const gameStore = useGameStore();
  const records = useRecordStore();
  const pool = usePuzzlePool();
  const achievements = useAchievements();

  const query = useQuery({
    // location.key makes every visit, including "New game" on the same URL, a fresh request.
    queryKey: ['puzzle', location.key, difficulty, number, seed],
    enabled: difficulty !== null,
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
    // Each result is a new object, so a retry abandons the old game again if that is what failed.
    structuralSharing: false,
    queryFn: () =>
      startGame(
        { difficulty: difficulty as Difficulty, number, seed },
        { gameStore, records, pool, fetchNewPuzzle, fetchPuzzleByNumber, randomSeed },
      ),
  });

  const started = query.data;
  const handled = useRef<StartedGame | null>(null);
  const [swap, setSwap] = useState<{ from: StartedGame; failed: boolean } | null>(null);

  useEffect(() => {
    if (!started?.replaces || handled.current === started) return;
    handled.current = started;
    abandonSavedGame(started.replaces, { records, gameStore, achievements })
      .then(() => {
        setSwap({ from: started, failed: false });
      })
      .catch((error: unknown) => {
        setSwap({ from: started, failed: true });
        reportFailure('abandon the game in progress')(error);
      });
  }, [started, records, gameStore, achievements]);

  const swapped = swap !== null && swap.from === started ? swap : null;
  const ready = started && (!started.replaces || swapped?.failed === false);

  return {
    data: ready ? started.game : undefined,
    isError: query.isError || swapped?.failed === true,
    refetch: query.refetch,
  };
}
