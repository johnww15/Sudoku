import { personalBests } from '@sudoku/shared';
import type { AchievementDefinition, Difficulty, PersonalBests } from '@sudoku/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { RECORDS_QUERY_KEY } from '../../../../constants/queryKeys';
import { reportFailure } from '../../../../logic/reportFailure/reportFailure';
import type { GameProgress } from '../../../../types/game';
import { useAchievements } from '../../../achievements/AchievementsContext';
import { newRecord, useRecordStore } from '../../../persistence/records/records';
import type { GameRecord, RecordStatus } from '../../../persistence/records/records';

/** What the completion screen needs: the game just played, how it ranks, and anything it unlocked. */
export interface GameResult {
  record: GameRecord;
  bests: PersonalBests;
  unlocked: AchievementDefinition[];
}

export interface FinishedPuzzle {
  id: string;
  difficulty: Difficulty;
  number: number;
}

/**
 * Ends a game and records it. `result` is set only for a win, which is what shows the completion
 * screen in place of the board; a loss is recorded just as quietly as it happened.
 *
 * The win is judged against the games played _before_ it, so a new personal best is still a best.
 */
export function useFinishGame(puzzle: FinishedPuzzle) {
  const records = useRecordStore();
  const queryClient = useQueryClient();
  const achievements = useAchievements();
  const [result, setResult] = useState<GameResult | null>(null);
  const { id, difficulty, number } = puzzle;

  const record = useCallback(
    async (status: RecordStatus, progress: GameProgress): Promise<GameRecord> => {
      const entry = newRecord({ id, difficulty, number, ...progress }, status);
      await records.add(entry);
      return entry;
    },
    [records, id, difficulty, number],
  );

  const onSolved = useCallback(
    (progress: GameProgress) => {
      (async () => {
        const previous = await records.list();
        const entry = await record('completed', progress);
        await queryClient.invalidateQueries({ queryKey: RECORDS_QUERY_KEY });
        const unlocked = await achievements.report({ type: 'game_completed' }, entry.id);
        setResult({ record: entry, bests: personalBests(previous, entry), unlocked });
      })().catch(reportFailure('record the finished game'));
    },
    [records, record, queryClient, achievements],
  );

  const onFailed = useCallback(
    (progress: GameProgress) => {
      record('failed', progress)
        .then(() => achievements.report({ type: 'game_abandoned' }))
        .catch(reportFailure('record the lost game'));
    },
    [record, achievements],
  );

  return { result, onSolved, onFailed };
}
