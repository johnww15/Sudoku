import { LEVEL_INFO } from '../../../../features/game/levels';
import type { SavedGame } from '../../../../features/persistence/saved/saved';
import styles from './ResumeConflictDialog.module.css';

interface ResumeConflictDialogProps {
  /** The unfinished game standing in the way. */
  saved: SavedGame;
  onResume: () => void;
  /** Give up the unfinished game and go on to the new one. */
  onDiscard: () => void;
  onCancel: () => void;
}

/**
 * Asks before a new game replaces one in progress, so a tap never throws away progress silently.
 */
export function ResumeConflictDialog({
  saved,
  onResume,
  onDiscard,
  onCancel,
}: ResumeConflictDialogProps) {
  return (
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
        {LEVEL_INFO[saved.difficulty].label} #{saved.number} is unfinished. Starting a new game will
        discard it.
      </p>
      <div className={styles.conflictActions}>
        <button type="button" className={styles.conflictPrimary} onClick={onResume}>
          Resume it
        </button>
        <button type="button" className={styles.conflictSecondary} onClick={onDiscard}>
          Start new game
        </button>
        <button type="button" className={styles.conflictSecondary} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
