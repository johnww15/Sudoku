import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { syncAchievements } from '../../../api/achievements';
import { ACHIEVEMENTS_QUERY_KEY } from '../../../constants/queryKeys';
import { reportFailure } from '../../../logic/reportFailure/reportFailure';
import { rememberedAccount } from '../../account/rememberedAccount';
import { useAccount } from '../../account/useAccount/useAccount';
import { useAchievements } from '../../achievements/AchievementsContext';
import { useAchievementStore } from '../../achievements/store';
import { useSync } from '../SyncContext';

/**
 * Keeps this device's copy of the account's achievements current: on signing in, after games are
 * saved and when a new theme is tried. It renders nothing.
 */
export function AchievementSync() {
  const username = useAccount().user?.username;
  const store = useAchievementStore();
  const { adopt } = useAchievements();
  const { sent } = useSync();
  const themes = useQuery({
    queryKey: ACHIEVEMENTS_QUERY_KEY,
    queryFn: () => store.load(),
  }).data?.themesTried.join();

  useEffect(() => {
    if (username === undefined) {
      // Signed out, not merely offline: the account's achievements leave with it.
      if (rememberedAccount() === null) {
        adopt(null, []).catch(reportFailure('forget the account’s achievements'));
      }
      return;
    }
    if (themes === undefined) return;
    let superseded = false;
    (async () => {
      const local = await store.load();
      const state = await syncAchievements({
        username,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        themesTried: local.themesTried,
        unlocks: local.unlocks.map(({ code, unlockedAt }) => ({ code, unlockedAt })),
      });
      if (superseded) return;
      const announce = [...(sent?.unlocked ?? []), ...state.unlocked].map((entry) => entry.code);
      await adopt({ username, unlocks: state.unlocks, progress: state.progress }, announce);
    })().catch(reportFailure('bring achievements up to date'));
    return () => {
      superseded = true;
    };
  }, [username, themes, sent, store, adopt]);

  return null;
}
