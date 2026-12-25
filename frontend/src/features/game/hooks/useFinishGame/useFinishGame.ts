import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { RECORDS_QUERY_KEY } from '../../../../constants/queryKeys';
import { reportFailure } from '../../../../logic/reportFailure/reportFailure';
import type { GameProgress } from '../../../../types/game';
import { useAchievements } from '../../../achievements/AchievementsContext';
import { useRecordStore } from '../../../persistence/records/records';
import { useGameStore } from '../../../persistence/saved/saved';
import { finishGame } from '../../logic/finishGame/finishGame';
import type { FinishedPuzzle, GameResult } from '../../logic/finishGame/finishGame';

/**
 * Ends a game through `finishGame`. `result` is set only for a win, which is what shows the
 * completion screen in place of the board; a loss is recorded just as quietly as it happened.
 */
export function useFinishGame(puzzle: FinishedPuzzle) {
  const records = useRecordStore();
  const gameStore = useGameStore();
  const achievements = useAchievements();
  const queryClient = useQueryClient();
  const [result, setResult] = useState<GameResult | null>(null);
  const { id, difficulty, number } = puzzle;

  const finish = useCallback(
    async (status: 'completed' | 'failed', progress: GameProgress) => {
      const stores = { records, gameStore, achievements };
      const ended = await finishGame({ id, difficulty, number }, status, progress, stores);
      await queryClient.invalidateQueries({ queryKey: RECORDS_QUERY_KEY });
      return ended;
    },
    [records, gameStore, achievements, queryClient, id, difficulty, number],
  );

  const onSolved = useCallback(
    (progress: GameProgress) => {
      finish('completed', progress)
        .then(setResult)
        .catch(reportFailure('record the finished game'));
    },
    [finish],
  );

  const onFailed = useCallback(
    (progress: GameProgress) => {
      finish('failed', progress).catch(reportFailure('record the lost game'));
    },
    [finish],
  );

  return { result, onSolved, onFailed };
}
