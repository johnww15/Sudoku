import { useLocation } from 'react-router';
import { ROUTES } from '../../../constants/routes';
import { reportFailure } from '../../../logic/reportFailure/reportFailure';
import styles from './PwaPrompts.module.css';
import { useUpdatePrompt } from '../useUpdatePrompt/useUpdatePrompt';

/**
 * Tells the player a new version is ready. It never appears during a game and never reloads the
 * page by itself; the player chooses when to refresh. Leaving a game saves it first, so the refresh
 * resumes where they stopped.
 */
export function UpdateNotice() {
  const { ready, applyUpdate, later } = useUpdatePrompt();
  const { pathname } = useLocation();
  if (!ready || pathname === ROUTES.play) return null;
  return (
    <section
      className={`${styles.card} ${styles.update}`}
      role="status"
      aria-label="Update available"
    >
      <p className={styles.text}>A new version is available.</p>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.primary}
          onClick={() => {
            applyUpdate().catch(reportFailure('apply the update'));
          }}
        >
          Refresh
        </button>
        <button type="button" className={styles.secondary} onClick={later}>
          Later
        </button>
      </div>
    </section>
  );
}
