import { ACHIEVEMENTS, computeMetrics } from '@sudoku/shared';
import type { AchievementDefinition, AchievementGroup } from '@sudoku/shared';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { ACHIEVEMENTS_QUERY_KEY, RECORDS_QUERY_KEY } from '../../../constants/queryKeys';
import { ROUTES } from '../../../constants/routes';
import { useRecordStore } from '../../persistence/records/records';
import styles from './AchievementsPage.module.css';
import { useAchievementStore } from '../store';

const GROUPS: { id: AchievementGroup; title: string }[] = [
  { id: 'progress', title: 'Progress' },
  { id: 'skill', title: 'Skill' },
  { id: 'streaks', title: 'Streaks' },
  { id: 'collection', title: 'Collection' },
  { id: 'secret', title: 'Hidden' },
];

function date(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function AchievementsPage() {
  const navigate = useNavigate();
  const records = useRecordStore();
  const store = useAchievementStore();
  const games = useQuery({
    queryKey: RECORDS_QUERY_KEY,
    queryFn: () => records.list(),
    gcTime: 0,
  });
  const data = useQuery({
    queryKey: ACHIEVEMENTS_QUERY_KEY,
    queryFn: () => store.load(),
    gcTime: 0,
  });

  const metrics = useMemo(
    () => computeMetrics({ games: games.data ?? [], themesTried: data.data?.themesTried ?? [] }),
    [games.data, data.data],
  );
  // This device's unlocks and the account's together, each dated by whichever came first.
  const unlockedAt = useMemo(() => {
    const dates = new Map<string, number>();
    const all = [...(data.data?.unlocks ?? []), ...(data.data?.account?.unlocks ?? [])];
    for (const { code, unlockedAt: at } of all) {
      dates.set(code, Math.min(at, dates.get(code) ?? at));
    }
    return dates;
  }, [data.data]);
  // The account may have seen more games than this device has.
  const current = (entry: AchievementDefinition) =>
    Math.max(entry.current(metrics), data.data?.account?.progress[entry.code] ?? 0);
  const ready = games.isSuccess && data.isSuccess;
  const total = ACHIEVEMENTS.length;
  const done = ACHIEVEMENTS.filter(
    (entry) => unlockedAt.has(entry.code) || current(entry) >= entry.target,
  ).length;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={() => void navigate(ROUTES.home)}>
          Home
        </button>
        <h1 className={styles.title}>Achievements</h1>
      </header>

      {!ready ? (
        <p className={styles.note}>Loading</p>
      ) : (
        <>
          <p className={styles.summary}>
            {done} of {total} unlocked
          </p>
          {GROUPS.map((group) => (
            <section key={group.id} aria-labelledby={`group-${group.id}`}>
              <h2 id={`group-${group.id}`} className={styles.section}>
                {group.title}
              </h2>
              <ul className={styles.list}>
                {ACHIEVEMENTS.filter((entry) => entry.group === group.id).map((entry) => (
                  <Item
                    key={entry.code}
                    definition={entry}
                    unlockedAt={unlockedAt.get(entry.code)}
                    current={current(entry)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </main>
  );
}

function Item({
  definition,
  unlockedAt,
  current,
}: {
  definition: AchievementDefinition;
  unlockedAt: number | undefined;
  current: number;
}) {
  const unlocked = unlockedAt !== undefined;
  const hidden = definition.secret === true && !unlocked;
  const shown = Math.min(current, definition.target);
  return (
    <li className={styles.item} data-state={unlocked ? 'unlocked' : hidden ? 'hidden' : 'locked'}>
      <span className={styles.name}>{hidden ? 'Hidden achievement' : definition.name}</span>
      <span className={styles.text}>
        {hidden ? 'Keep playing to find out what this is.' : definition.description}
      </span>
      {unlocked ? (
        <span className={styles.when}>Unlocked {date(unlockedAt)}</span>
      ) : (
        !hidden &&
        definition.target > 1 && (
          <>
            <progress
              className={styles.bar}
              max={definition.target}
              value={shown}
              aria-label={`${definition.name} progress`}
            />
            <span className={styles.when}>
              {shown} of {definition.target}
            </span>
          </>
        )
      )}
    </li>
  );
}
