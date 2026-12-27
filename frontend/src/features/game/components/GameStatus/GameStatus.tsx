import { formatElapsed, STRIKE_LIMIT } from '@sudoku/shared';
import styles from './GameStatus.module.css';

interface GameStatusProps {
  elapsedMs: number;
  mistakes: number;
  mistakeLabel: string;
  paused: boolean;
  /** False until there is something to pause. */
  canPause: boolean;
  onTogglePause: () => void;
}

/** The clock, the mistakes and the pause button above the number pad. */
export function GameStatus({
  elapsedMs,
  mistakes,
  mistakeLabel,
  paused,
  canPause,
  onTogglePause,
}: GameStatusProps) {
  return (
    <div className={styles.status}>
      <p className={styles.statusItem} role="timer" aria-label={`Time ${formatElapsed(elapsedMs)}`}>
        <span aria-hidden="true">{formatElapsed(elapsedMs)}</span>
      </p>
      <p className={styles.statusItem} data-warn={mistakes >= STRIKE_LIMIT - 1 || undefined}>
        {mistakeLabel}
      </p>
      <button
        type="button"
        className={styles.pauseButton}
        aria-pressed={paused}
        disabled={!canPause}
        onClick={onTogglePause}
      >
        {paused ? 'Resume' : 'Pause'}
      </button>
    </div>
  );
}
