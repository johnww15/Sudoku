import { formatElapsed } from '@sudoku/shared';
import type { AchievementDefinition, PersonalBests } from '@sudoku/shared';
import styles from './Completion.module.css';
import { LEVEL_INFO } from '../../features/game/levels';
import type { GameRecord } from '../../features/persistence/records/records';

interface CompletionProps {
  record: GameRecord;
  bests: PersonalBests;
  /** Achievements this win unlocked. */
  unlocked?: readonly AchievementDefinition[];
  onNewGame: () => void;
  onReplay: () => void;
  onHome: () => void;
  onStats: () => void;
}

export function Completion({
  record,
  bests,
  unlocked = [],
  onNewGame,
  onReplay,
  onHome,
  onStats,
}: CompletionProps) {
  const level = LEVEL_INFO[record.difficulty].label;
  const hints = record.hintsUsed === 1 ? '1 hint used' : `${record.hintsUsed} hints used`;
  const mistakes = record.mistakes === 1 ? '1 mistake' : `${record.mistakes} mistakes`;
  const highlights = [
    bests.firstWin ? `First ${level} win` : null,
    bests.bestOverall ? 'New best time' : null,
    bests.bestHintFree && !bests.firstWin ? 'New hint-free best' : null,
  ].filter((text): text is string => text !== null);

  return (
    <main className={styles.page} aria-labelledby="completion-title">
      <h1 id="completion-title" className={styles.title}>
        Solved!
      </h1>
      <p className={styles.puzzle}>
        {level} #{record.number}
      </p>

      <p
        className={styles.time}
        role="timer"
        aria-label={`Time ${formatElapsed(record.elapsedMs)}`}
      >
        {formatElapsed(record.elapsedMs)}
      </p>

      {record.hintFree ? (
        <p className={styles.badge} data-kind="hint-free">
          Hint-free
        </p>
      ) : null}

      {highlights.length > 0 && (
        <ul className={styles.highlights} aria-label="Personal bests">
          {highlights.map((text) => (
            <li key={text} className={styles.best}>
              {text}
            </li>
          ))}
        </ul>
      )}

      {unlocked.length > 0 && (
        <section className={styles.unlocked} aria-label="Achievements unlocked">
          <h2 className={styles.unlockedTitle}>Achievements unlocked</h2>
          <ul className={styles.unlockedList}>
            {unlocked.map((entry) => (
              <li key={entry.code} className={styles.unlockedItem}>
                <strong>{entry.name}</strong>
                <span className={styles.unlockedDescription}>{entry.description}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <dl className={styles.facts}>
        <div className={styles.fact}>
          <dt className={styles.factLabel}>Mistakes</dt>
          <dd className={styles.factValue}>{record.mistakes === 0 ? 'None' : mistakes}</dd>
        </div>
        <div className={styles.fact}>
          <dt className={styles.factLabel}>Hints</dt>
          <dd className={styles.factValue}>{record.hintFree ? 'None' : hints}</dd>
        </div>
      </dl>

      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={onNewGame}>
          New game
        </button>
        <button type="button" className={styles.secondary} onClick={onHome}>
          Home
        </button>
        <button type="button" className={styles.secondary} onClick={onReplay}>
          Replay this puzzle
        </button>
        <button type="button" className={styles.link} onClick={onStats}>
          View stats
        </button>
      </div>
    </main>
  );
}
