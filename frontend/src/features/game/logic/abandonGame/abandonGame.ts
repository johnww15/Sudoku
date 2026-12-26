import type { AchievementsApi } from '../../../achievements/AchievementsContext';
import { abandonedRecord } from '../../../persistence/records/records';
import type { RecordStore } from '../../../persistence/records/records';
import type { GameStore, SavedGame } from '../../../persistence/saved/saved';

export interface AbandonStores {
  records: RecordStore;
  gameStore: GameStore;
  achievements: Pick<AchievementsApi, 'report'>;
}

/**
 * Gives up the game in progress: it is kept as an abandoned record, cleared from storage, and
 * reported so streak and "games played" achievements see it.
 *
 * All three steps belong together. Home does this when the player starts a new game over an old
 * one, and Play when a different puzzle is loaded, so they must not drift apart.
 */
export async function abandonSavedGame(saved: SavedGame, stores: AbandonStores): Promise<void> {
  const { records, gameStore, achievements } = stores;
  await records.add(abandonedRecord(saved));
  await gameStore.clear();
  await achievements.report({ type: 'game_abandoned' });
}
