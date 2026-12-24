import { DIFFICULTY_ORDER, formatElapsed } from '@sudoku/shared';
import type { Difficulty } from '@sudoku/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useAchievements } from '../../features/achievements/AchievementsContext';
import { ApiStatus } from '../../components/ApiStatus/ApiStatus';
import { RECORDS_QUERY_KEY, SAVED_QUERY_KEY } from '../../constants/queryKeys';
import { playPath, ROUTES } from '../../constants/routes';
import styles from './Home.module.css';
import { LEVEL_INFO, randomSeed } from '../../features/game/levels';
import {
  abandonedRecord,
  playedPuzzles,
  useRecordStore,
} from '../../features/persistence/records/records';
import { InstallCard } from '../../features/pwa/PwaPrompts/PwaPrompts';
import { useGameStore } from '../../features/persistence/saved/saved';
import type { SavedGame } from '../../features/persistence/saved/saved';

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

  const [goDifficulty, setGoDifficulty] = useState<Difficulty>('easy');
  const [goNumber, setGoNumber] = useState('');
  const number = Number(goNumber);
  const numberValid = Number.isInteger(number) && number >= 1;

  // Starting a game while one is in progress asks first, so a tap never throws progress away.
  const [conflict, setConflict] = useState<{ path: string; saved: SavedGame } | null>(null);
  const start = async (path: string) => {
    const saved = await gameStore.load();
    if (saved) setConflict({ path, saved });
    else void navigate(path);
  };

  const onGo = (event: FormEvent) => {
    event.preventDefault();
    if (!numberValid) return;
    const seen = played.data?.some(
      (entry) => entry.difficulty === goDifficulty && entry.number === number,
    );
    void start(playPath(goDifficulty, number, seen ? randomSeed() : undefined));
  };

  return (
    <main className={styles.home}>
      <h1 className={styles.title}>Sudoku</h1>
      <p className={styles.lead}>Choose a difficulty</p>

      {conflict && (
        <div
          className={styles.conflict}
          role="alertdialog"
          aria-labelledby="conflict-title"
          aria-describedby="conflict-text"
        >
          <h2 id="conflict-title" className={styles.conflictTitle}>
            Game in progress
          </h2>
          <p id="conflict-text" className={styles.conflictText}>
            {LEVEL_INFO[conflict.saved.difficulty].label} #{conflict.saved.number} is unfinished.
            Starting a new game will discard it.
          </p>
          <div className={styles.conflictActions}>
            <button
              type="button"
              className={styles.conflictPrimary}
              onClick={() => void navigate(playPath(conflict.saved.difficulty))}
            >
              Resume it
            </button>
            <button
              type="button"
              className={styles.conflictSecondary}
              onClick={() => {
                // The game being left behind is kept as an abandoned record.
                void records
                  .add(abandonedRecord(conflict.saved))
                  .then(() => gameStore.clear())
                  .then(() => achievements.report({ type: 'game_abandoned' }))
                  .then(() => navigate(conflict.path));
              }}
            >
              Start new game
            </button>
            <button
              type="button"
              className={styles.conflictSecondary}
              onClick={() => {
                setConflict(null);
              }}
            >
              Cancel
            </button>
          </div>
        </div>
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
            <button
              type="button"
              className={styles.level}
              onClick={() => void start(playPath(level))}
            >
              <span className={styles.levelName}>{LEVEL_INFO[level].label}</span>
              <span className={styles.levelBlurb}>{LEVEL_INFO[level].blurb}</span>
            </button>
          </li>
        ))}
      </ul>

      {last && (
        <button
          type="button"
          className={styles.secondary}
          onClick={() => void start(playPath(last.difficulty, last.number, randomSeed()))}
        >
          Play again: {LEVEL_INFO[last.difficulty].label} #{last.number}
        </button>
      )}

      <form className={styles.goTo} onSubmit={onGo}>
        <label className={styles.goLabel}>
          Go to puzzle
          <span className={styles.goFields}>
            <select
              className={styles.goSelect}
              aria-label="Difficulty"
              value={goDifficulty}
              onChange={(event) => {
                setGoDifficulty(event.target.value as Difficulty);
              }}
            >
              {DIFFICULTY_ORDER.map((level) => (
                <option key={level} value={level}>
                  {LEVEL_INFO[level].label}
                </option>
              ))}
            </select>
            <input
              className={styles.goInput}
              aria-label="Puzzle number"
              inputMode="numeric"
              placeholder="#"
              value={goNumber}
              onChange={(event) => {
                setGoNumber(event.target.value.trim());
              }}
            />
            <button type="submit" className={styles.goButton} disabled={!numberValid}>
              Go
            </button>
          </span>
        </label>
      </form>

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

      <InstallCard />
      <ApiStatus />
    </main>
  );
}
