import { DIFFICULTY_ORDER, formatElapsed } from '@sudoku/shared';
import type { Difficulty } from '@sudoku/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ApiStatus } from '../../components/ApiStatus/ApiStatus';
import { RECORDS_QUERY_KEY, SAVED_QUERY_KEY } from '../../constants/queryKeys';
import { playPath, ROUTES } from '../../constants/routes';
import { useAchievements } from '../../features/achievements/AchievementsContext';
import { LEVEL_INFO, randomSeed } from '../../features/game/levels';
import { abandonSavedGame } from '../../features/persistence/abandonGame/abandonGame';
import { playedPuzzles, useRecordStore } from '../../features/persistence/records/records';
import { useGameStore } from '../../features/persistence/saved/saved';
import type { SavedGame } from '../../features/persistence/saved/saved';
import { InstallCard } from '../../features/pwa/PwaPrompts/PwaPrompts';
import { reportFailure } from '../../logic/reportFailure/reportFailure';
import { GoToPuzzle } from './components/GoToPuzzle/GoToPuzzle';
import { ResumeConflictDialog } from './components/ResumeConflictDialog/ResumeConflictDialog';
import styles from './Home.module.css';

export function Home() {
  const navigate = useNavigate();
  const gameStore = useGameStore();
  const records = useRecordStore();
  const achievements = useAchievements();

  const resumable = useQuery({
    queryKey: SAVED_QUERY_KEY,
    queryFn: () => gameStore.load(),
    gcTime: 0,
  });
  const inProgress = resumable.data;

  const played = useQuery({
    queryKey: RECORDS_QUERY_KEY,
    queryFn: () => records.list(),
    select: playedPuzzles,
    gcTime: 0,
  });
  const last = played.data?.at(-1);

  // Starting a game while one is in progress asks first, so a tap never throws progress away.
  const [conflict, setConflict] = useState<{ path: string; saved: SavedGame } | null>(null);
  const start = (path: string) => {
    gameStore
      .load()
      .then((saved) => {
        if (saved) setConflict({ path, saved });
        else void navigate(path);
      })
      .catch(reportFailure('start a new game'));
  };

  /** A puzzle already finished is replayed in disguise, so it does not look like the same grid. */
  const goTo = (difficulty: Difficulty, number: number) => {
    const seen = played.data?.some(
      (entry) => entry.difficulty === difficulty && entry.number === number,
    );
    start(playPath(difficulty, number, seen ? randomSeed() : undefined));
  };

  return (
    <main className={styles.home}>
      {/* Two groups, so a short landscape screen can stand them side by side instead of
          scrolling: what starts a game, and what leaves for somewhere else. */}
      <div className={styles.primary}>
        <header className={styles.header}>
          <h1 className={styles.title}>Sudoku</h1>
          <p className={styles.lead}>Choose a difficulty</p>
        </header>

        {conflict && (
          <ResumeConflictDialog
            saved={conflict.saved}
            onResume={() => void navigate(playPath(conflict.saved.difficulty))}
            onDiscard={() => {
              abandonSavedGame(conflict.saved, { records, gameStore, achievements })
                .then(() => navigate(conflict.path))
                .catch(reportFailure('discard the game in progress'));
            }}
            onCancel={() => {
              setConflict(null);
            }}
          />
        )}

        {inProgress && !conflict && (
          <button
            type="button"
            className={styles.resume}
            onClick={() => void navigate(playPath(inProgress.difficulty))}
          >
            <span className={styles.levelName}>Resume</span>
            <span className={styles.levelBlurb}>
              {LEVEL_INFO[inProgress.difficulty].label} #{inProgress.number} {'·'}{' '}
              {formatElapsed(inProgress.elapsedMs)}
            </span>
          </button>
        )}

        <ul className={styles.levels}>
          {DIFFICULTY_ORDER.map((level) => (
            <li key={level}>
              <button type="button" className={styles.level} onClick={() => start(playPath(level))}>
                <span className={styles.levelName}>{LEVEL_INFO[level].label}</span>
                <span className={styles.levelBlurb}>{LEVEL_INFO[level].blurb}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className={styles.side}>
        {last && (
          <button
            type="button"
            className={styles.secondary}
            onClick={() => start(playPath(last.difficulty, last.number, randomSeed()))}
          >
            Play again: {LEVEL_INFO[last.difficulty].label} #{last.number}
          </button>
        )}

        <GoToPuzzle onGo={goTo} />

        <nav className={styles.nav} aria-label="Other pages">
          <button
            type="button"
            className={styles.secondary}
            onClick={() => void navigate(ROUTES.stats)}
          >
            Stats
          </button>
          <button
            type="button"
            className={styles.secondary}
            onClick={() => void navigate(ROUTES.achievements)}
          >
            Achievements
          </button>
          <button
            type="button"
            className={styles.secondary}
            onClick={() => void navigate(ROUTES.settings)}
          >
            Settings
          </button>
        </nav>

        <InstallCard />
        <ApiStatus />
      </div>
    </main>
  );
}
