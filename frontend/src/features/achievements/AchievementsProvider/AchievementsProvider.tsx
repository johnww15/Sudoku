import { ACHIEVEMENTS, computeMetrics, evaluate } from '@sudoku/shared';
import type { AchievementDefinition, AchievementEvent } from '@sudoku/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ACHIEVEMENTS_QUERY_KEY } from '../../../constants/queryKeys';
import { reportFailure } from '../../../logic/reportFailure/reportFailure';
import { useRecordStore } from '../../persistence/records/records';
import { useResolvedTheme } from '../../theme/useApplySettings/useApplySettings';
import styles from './AchievementsProvider.module.css';
import { AchievementsContext } from '../AchievementsContext';
import { unlockedCodes, useAchievementStore } from '../store';
import type { AccountAchievements } from '../store';

const TOAST_MS = 4500;

interface Toast {
  key: number;
  definition: AchievementDefinition;
}

export function AchievementsProvider({ children }: { children: ReactNode }) {
  const store = useAchievementStore();
  const records = useRecordStore();
  const queryClient = useQueryClient();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextKey = useRef(0);
  // Reports run one after another, so two at once can never award the same thing twice.
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const show = useCallback((definitions: AchievementDefinition[]) => {
    if (definitions.length === 0) return;
    const added = definitions.map((definition) => ({ key: nextKey.current++, definition }));
    setToasts((current) => [...current, ...added]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => !added.includes(toast)));
    }, TOAST_MS);
  }, []);

  // Everything that reads and then writes the store takes its turn here.
  const enqueue = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const result = queue.current.then(task, task);
    queue.current = result.catch(() => undefined);
    return result;
  }, []);

  const report = useCallback(
    (event: AchievementEvent, gameId?: string): Promise<AchievementDefinition[]> => {
      const run = async (): Promise<AchievementDefinition[]> => {
        const [data, games] = await Promise.all([store.load(), records.list()]);
        const metrics = computeMetrics({ games, themesTried: data.themesTried });
        const unlocked = unlockedCodes(data);
        const fresh = evaluate(ACHIEVEMENTS, metrics, unlocked, event);
        if (fresh.length === 0) return [];
        const now = Date.now();
        await store.save({
          ...data,
          unlocks: [
            ...data.unlocks,
            ...fresh.map((definition) => ({
              code: definition.code,
              unlockedAt: now,
              gameId: gameId ?? null,
            })),
          ],
        });
        await queryClient.invalidateQueries({ queryKey: ACHIEVEMENTS_QUERY_KEY });
        return fresh;
      };
      return enqueue(run).then((fresh) => {
        // A win shows its achievements on the completion screen; everything else shows a toast.
        if (event.type !== 'game_completed') show(fresh);
        return fresh;
      });
    },
    [store, records, queryClient, show, enqueue],
  );

  const adopt = useCallback(
    async (account: AccountAchievements | null, announce: readonly string[]) => {
      const fresh = await enqueue(async () => {
        const data = await store.load();
        if (account === null && data.account === undefined) return [];
        const known = unlockedCodes(data);
        const { unlocks, themesTried } = data;
        await store.save({ unlocks, themesTried, ...(account ? { account } : {}) });
        await queryClient.invalidateQueries({ queryKey: ACHIEVEMENTS_QUERY_KEY });
        return ACHIEVEMENTS.filter(
          (entry) => announce.includes(entry.code) && !known.has(entry.code),
        );
      });
      show(fresh);
    },
    [store, queryClient, show, enqueue],
  );

  // Every theme the player sees counts as tried, starting with the one in use.
  const theme = useResolvedTheme();
  useEffect(() => {
    (async () => {
      const added = await enqueue(async () => {
        const data = await store.load();
        if (data.themesTried.includes(theme)) return false;
        await store.save({ ...data, themesTried: [...data.themesTried, theme] });
        await queryClient.invalidateQueries({ queryKey: ACHIEVEMENTS_QUERY_KEY });
        return true;
      });
      if (added) await report({ type: 'theme_changed' });
    })().catch(reportFailure('record the theme as tried'));
  }, [theme, store, queryClient, report, enqueue]);

  const api = useMemo(() => ({ report, adopt }), [report, adopt]);
  return (
    <AchievementsContext.Provider value={api}>
      {children}
      <div className={styles.stack} role="status" aria-live="polite">
        {toasts.map(({ key, definition }) => (
          <p key={key} className={styles.toast}>
            <span className={styles.label}>Achievement unlocked</span>
            <strong>{definition.name}</strong>
          </p>
        ))}
      </div>
    </AchievementsContext.Provider>
  );
}
