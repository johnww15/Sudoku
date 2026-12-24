import { ACHIEVEMENTS, computeMetrics, evaluate } from '@sudoku/shared';
import type { AchievementDefinition, AchievementEvent } from '@sudoku/shared';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { useRecordStore } from '../persistence/records';
import { useResolvedTheme } from '../theme/useApplySettings';
import styles from './Toasts.module.css';
import { ACHIEVEMENTS_QUERY_KEY, useAchievementStore } from './store';

const TOAST_MS = 4500;

export interface AchievementsApi {
  /** Records that something happened and returns whatever it newly unlocked. */
  report(event: AchievementEvent, gameId?: string): Promise<AchievementDefinition[]>;
}

const AchievementsContext = createContext<AchievementsApi>({ report: () => Promise.resolve([]) });

export function useAchievements(): AchievementsApi {
  return useContext(AchievementsContext);
}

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

  const report = useCallback(
    (event: AchievementEvent, gameId?: string): Promise<AchievementDefinition[]> => {
      const run = async (): Promise<AchievementDefinition[]> => {
        const [data, games] = await Promise.all([store.load(), records.list()]);
        const metrics = computeMetrics({ games, themesTried: data.themesTried });
        const unlocked = new Set(data.unlocks.map((entry) => entry.code));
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
      const result = queue.current.then(run, run);
      queue.current = result.catch(() => undefined);
      return result.then((fresh) => {
        // A win shows its achievements on the completion screen; everything else shows a toast.
        if (event.type !== 'game_completed') show(fresh);
        return fresh;
      });
    },
    [store, records, queryClient, show],
  );

  // Every theme the player sees counts as tried, starting with the one in use.
  const theme = useResolvedTheme();
  useEffect(() => {
    void (async () => {
      const data = await store.load();
      if (data.themesTried.includes(theme)) return;
      await store.save({ ...data, themesTried: [...data.themesTried, theme] });
      await queryClient.invalidateQueries({ queryKey: ACHIEVEMENTS_QUERY_KEY });
      await report({ type: 'theme_changed' });
    })();
  }, [theme, store, queryClient, report]);

  const api = useMemo(() => ({ report }), [report]);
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
