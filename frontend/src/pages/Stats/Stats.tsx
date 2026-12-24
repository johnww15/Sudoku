import { computeStats, DIFFICULTY_ORDER, formatElapsed } from '@sudoku/shared';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { LEVEL_INFO } from '../../features/game/levels';
import { RECORDS_QUERY_KEY } from '../../constants/queryKeys';
import { ROUTES } from '../../constants/routes';
import { useRecordStore } from '../../features/persistence/records/records';
import type { GameRecord, RecordStatus } from '../../features/persistence/records/records';
import styles from './Stats.module.css';

const STATUS_LABEL: Record<RecordStatus, string> = {
  completed: 'Won',
  failed: 'Failed',
  abandoned: 'Abandoned',
};

const time = (ms: number | null) => (ms === null ? '–' : formatElapsed(ms));

function when(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function describe(record: GameRecord): string {
  if (record.status !== 'completed') return STATUS_LABEL[record.status];
  return record.hintFree
    ? 'Won, hint-free'
    : `Won, ${record.hintsUsed} ${record.hintsUsed === 1 ? 'hint' : 'hints'}`;
}

export function Stats() {
  const navigate = useNavigate();
  const store = useRecordStore();
  const records = useQuery({
    queryKey: RECORDS_QUERY_KEY,
    queryFn: () => store.list(),
    gcTime: 0,
  });
  const stats = useMemo(() => computeStats(records.data ?? []), [records.data]);
  const recent = useMemo(
    () => [...(records.data ?? [])].sort((a, b) => b.endedAt - a.endedAt),
    [records.data],
  );

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={() => void navigate(ROUTES.home)}>
          Home
        </button>
        <h1 className={styles.title}>Stats</h1>
      </header>

      {records.isPending ? (
        <p className={styles.empty}>Loading</p>
      ) : stats.played === 0 ? (
        <section className={styles.emptyState}>
          <p className={styles.empty}>No games yet.</p>
          <p className={styles.hint}>
            Finish a puzzle and your results and best times appear here.
          </p>
          <button
            type="button"
            className={styles.primary}
            onClick={() => void navigate(ROUTES.home)}
          >
            Play a game
          </button>
        </section>
      ) : (
        <>
          <section aria-labelledby="summary-title">
            <h2 id="summary-title" className={styles.section}>
              Summary
            </h2>
            <dl className={styles.summary}>
              <div className={styles.summaryItem}>
                <dt className={styles.summaryLabel}>Played</dt>
                <dd className={styles.summaryValue}>{stats.played}</dd>
              </div>
              <div className={styles.summaryItem}>
                <dt className={styles.summaryLabel}>Won</dt>
                <dd className={styles.summaryValue}>{stats.won}</dd>
              </div>
              <div className={styles.summaryItem}>
                <dt className={styles.summaryLabel}>Win rate</dt>
                <dd className={styles.summaryValue}>
                  {stats.winRate === null ? '–' : `${Math.round(stats.winRate * 100)}%`}
                </dd>
              </div>
              <div className={styles.summaryItem}>
                <dt className={styles.summaryLabel}>Streak</dt>
                <dd className={styles.summaryValue}>{stats.streak.current}</dd>
              </div>
              <div className={styles.summaryItem}>
                <dt className={styles.summaryLabel}>Longest streak</dt>
                <dd className={styles.summaryValue}>{stats.streak.longest}</dd>
              </div>
            </dl>
            <p className={styles.note}>
              Played counts every finished, failed or abandoned game. A streak is days in a row with
              a game.
            </p>
          </section>

          <section aria-labelledby="best-title">
            <h2 id="best-title" className={styles.section}>
              Best times
            </h2>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col" className={styles.headCellStart}>
                    Difficulty
                  </th>
                  <th scope="col" className={styles.headCell}>
                    Hint-free
                  </th>
                  <th scope="col" className={styles.headCell}>
                    Any
                  </th>
                </tr>
              </thead>
              <tbody>
                {DIFFICULTY_ORDER.map((level) => (
                  <tr key={level}>
                    <th scope="row" className={styles.rowHeader}>
                      {LEVEL_INFO[level].label}
                    </th>
                    <td className={styles.cell}>{time(stats.best[level].hintFree)}</td>
                    <td className={styles.cell}>{time(stats.best[level].overall)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section aria-labelledby="recent-title" className={styles.recentSection}>
            <h2 id="recent-title" className={styles.section}>
              Recent games
            </h2>
            <ul className={styles.recent} aria-label="Recent games">
              {recent.map((record) => (
                <li key={record.id} className={styles.row} data-status={record.status}>
                  <span className={styles.what}>
                    {LEVEL_INFO[record.difficulty].label} #{record.number}
                  </span>
                  <span className={styles.result}>{describe(record)}</span>
                  <span className={styles.when}>
                    {record.status === 'completed' ? `${time(record.elapsedMs)} · ` : ''}
                    {when(record.endedAt)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
