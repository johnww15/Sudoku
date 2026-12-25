import { personalBests } from '@sudoku/shared';
import type { AchievementDefinition, Difficulty, PersonalBests } from '@sudoku/shared';
import type { GameProgress } from '../../../../types/game';
import type { AchievementsApi } from '../../../achievements/AchievementsContext';
import { newRecord } from '../../../persistence/records/records';
import type { GameRecord, RecordStore } from '../../../persistence/records/records';
import type { GameStore } from '../../../persistence/saved/saved';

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

export interface FinishStores {
  records: RecordStore;
  gameStore: GameStore;
  achievements: Pick<AchievementsApi, 'report'>;
}

/**
 * Ends a game that was won or lost. The order of the writes matters, because the app can be closed
 * between any two of them:
 *
 * 1. Record the result. Until this is done the game is still saved, so it can be played out again.
 * 2. Clear the saved game. Closing before this offers a recorded game for resume, which at worst
 *    records it twice; the other order could lose it.
 * 3. Award achievements. These are worked out from the records, so a missed award is made later.
 *
 * A win is ranked against the games played _before_ it, so a new personal best is still a best.
 */
export async function finishGame(
  puzzle: FinishedPuzzle,
  status: 'completed' | 'failed',
  progress: GameProgress,
  { records, gameStore, achievements }: FinishStores,
): Promise<GameResult> {
  const previous = await records.list();
  const { id, difficulty, number } = puzzle;
  const record = newRecord({ id, difficulty, number, ...progress }, status);
  await records.add(record);
  await gameStore.clear();
  const unlocked =
    status === 'completed'
      ? await achievements.report({ type: 'game_completed' }, record.id)
      : await achievements.report({ type: 'game_abandoned' });
  return { record, bests: personalBests(previous, record), unlocked };
}
