import { useNavigate } from 'react-router';
import { ROUTES } from '../../../constants/routes';
import styles from './PuzzleError.module.css';

interface PuzzleErrorProps {
  title: string;
  /** Left out when there is nothing to add, as for an unknown difficulty in the URL. */
  message?: string;
  /** Shows a "Try again" button when the failure may be temporary. */
  onRetry?: () => void;
}

/** Shown in place of the board when no puzzle could be loaded. */
export function PuzzleError({ title, message, onRetry }: PuzzleErrorProps) {
  const navigate = useNavigate();
  return (
    <main className={styles.page} role={onRetry ? 'alert' : undefined}>
      <h1 className={styles.heading}>{title}</h1>
      {message !== undefined && <p className={styles.message}>{message}</p>}
      {onRetry && (
        <button type="button" className={styles.primary} onClick={onRetry}>
          Try again
        </button>
      )}
      <button
        type="button"
        className={onRetry ? styles.secondary : styles.primary}
        onClick={() => void navigate(ROUTES.home)}
      >
        Back to home
      </button>
    </main>
  );
}
