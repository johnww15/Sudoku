import { DIFFICULTY_ORDER, formatElapsed } from '@sudoku/shared';
import type { Difficulty } from '@sudoku/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { POOL_FULL_QUERY_KEY, RECORDS_QUERY_KEY, SAVED_QUERY_KEY } from '../../constants/queryKeys';
import { playPath, ROUTES } from '../../constants/routes';
import { useAccount } from '../../features/account/useAccount/useAccount';
import { useAchievements } from '../../features/achievements/AchievementsContext';
import { LEVEL_INFO, randomSeed } from '../../features/game/levels';
import { abandonSavedGame } from '../../features/game/logic/abandonGame/abandonGame';
import { playedPuzzles, useRecordStore } from '../../features/persistence/records/records';
import { useGameStore } from '../../features/persistence/saved/saved';
import type { SavedGame } from '../../features/persistence/saved/saved';
import { InstallHint } from '../../features/pwa/InstallHint/InstallHint';
import { SyncStatus } from '../../features/sync/SyncStatus/SyncStatus';
import { reportFailure } from '../../logic/reportFailure/reportFailure';
import { GoToPuzzle } from './components/GoToPuzzle/GoToPuzzle';
import { ResumeConflictDialog } from './components/ResumeConflictDialog/ResumeConflictDialog';
import styles from './Home.module.css';

export function Home() {
  const navigate = useNavigate();
  const gameStore = useGameStore();
  const records = useRecordStore();
  const achievements = useAchievements();
  const { user, isError: accountUnknown } = useAccount();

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

  // Set by the background refill, which is the only thing that ever knows.
  const storageFull = useQuery({
    queryKey: POOL_FULL_QUERY_KEY,
    queryFn: () => false,
    staleTime: Infinity,
    gcTime: Infinity,
  }).data;

  // Starting a game while one is in progress asks first, so a tap never throws progress away.
  const [conflict, setConflict] = useState<{ path: string; saved: SavedGame } | null>(null);
  const [choosingPuzzle, setChoosingPuzzle] = useState(false);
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

  // Resume and Play again share the first row, and either one alone takes the whole row.
  const wideResume = inProgress && !last;
  const widePlayAgain = last && !inProgress;

  return (
    <main className={styles.home}>
      <header className={styles.header}>
        {(user !== undefined || accountUnknown) && (
          <button
            type="button"
            className={styles.account}
            aria-label={user ? `Account: ${user.username}` : undefined}
            onClick={() => void navigate(ROUTES.account)}
          >
            {user ? user.username : 'Log in'}
          </button>
        )}
        <h1 className={styles.title}>Sudoku</h1>
        <p className={styles.lead}>
          Choose a difficulty
          <SyncStatus storageFull={storageFull} />
        </p>
      </header>

      {/* One thing is asked at a time. A question or the puzzle picker takes the place of the
          choices: nothing beside it can be answered until it is, and a phone on its side has no
          room for both. */}
      {conflict ? (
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
      ) : choosingPuzzle ? (
        <GoToPuzzle
          onGo={goTo}
          onBack={() => {
            setChoosingPuzzle(false);
          }}
        />
      ) : (
        <ul className={styles.choices}>
          {inProgress && (
            <li className={wideResume ? styles.wide : undefined}>
              <button
                type="button"
                className={styles.choice}
                onClick={() => void navigate(playPath(inProgress.difficulty))}
              >
                <span className={styles.choiceName}>Resume</span>
                <span className={styles.choiceBlurb}>
                  {LEVEL_INFO[inProgress.difficulty].label} #{inProgress.number} {'·'}{' '}
                  {formatElapsed(inProgress.elapsedMs)}
                </span>
              </button>
            </li>
          )}

          {last && (
            <li className={widePlayAgain ? styles.wide : undefined}>
              <button
                type="button"
                className={styles.choice}
                onClick={() => start(playPath(last.difficulty, last.number, randomSeed()))}
              >
                <span className={styles.choiceName}>Play again</span>
                <span className={styles.choiceBlurb}>
                  {LEVEL_INFO[last.difficulty].label} #{last.number}
                </span>
              </button>
            </li>
          )}

          {DIFFICULTY_ORDER.map((level) => (
            <li key={level}>
              <button
                type="button"
                className={styles.choice}
                onClick={() => start(playPath(level))}
              >
                <span className={styles.choiceName}>{LEVEL_INFO[level].label}</span>
                <span className={styles.choiceBlurb}>{LEVEL_INFO[level].blurb}</span>
              </button>
            </li>
          ))}

          <li className={styles.wide}>
            <button
              type="button"
              className={styles.choice}
              onClick={() => {
                setChoosingPuzzle(true);
              }}
            >
              <span className={styles.choiceName}>Go to puzzle</span>
              <span className={styles.choiceBlurb}>Open one by its number</span>
            </button>
          </li>
        </ul>
      )}

      <nav className={styles.nav} aria-label="Other pages">
        <button
          type="button"
          className={styles.navLink}
          onClick={() => void navigate(ROUTES.stats)}
        >
          Stats
        </button>
        <button
          type="button"
          className={styles.navLink}
          onClick={() => void navigate(ROUTES.achievements)}
        >
          Achievements
        </button>
        <button
          type="button"
          className={styles.navLink}
          onClick={() => void navigate(ROUTES.settings)}
        >
          Settings
        </button>
      </nav>

      <InstallHint />
    </main>
  );
}
