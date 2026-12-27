import { formatElapsed } from '@sudoku/shared';
import type { ReactNode } from 'react';
import styles from './GameOver.module.css';

interface GameOverProps {
  /** Won, as opposed to ended by three strikes. */
  solved: boolean;
  elapsedMs: number;
  mistakeLabel: string;
  actions?: ReactNode;
  /** Offered after a win when no other actions are given. */
  onPlayAgain: () => void;
}

/** What takes the number pad's place once the game has ended. */
export function GameOver({ solved, elapsedMs, mistakeLabel, actions, onPlayAgain }: GameOverProps) {
  return (
    <div role={solved ? 'status' : 'alert'} className={styles.solved}>
      <p className={styles.solvedText}>{solved ? 'Solved!' : 'Game over'}</p>
      <p className={styles.solvedStats}>
        {solved ? (
          <>
            {formatElapsed(elapsedMs)} {'·'} {mistakeLabel}
          </>
        ) : (
          <>
            Three strikes {'·'} {formatElapsed(elapsedMs)}
          </>
        )}
      </p>
      {actions ??
        (solved && (
          <button type="button" className={styles.again} onClick={onPlayAgain}>
            Play again
          </button>
        ))}
    </div>
  );
}
