import { useLocation } from 'react-router';
import { ROUTES } from '../../../constants/routes';
import { reportFailure } from '../../../logic/reportFailure/reportFailure';
import styles from './PwaPrompts.module.css';
import { useInstallPrompt } from '../useInstallPrompt/useInstallPrompt';
import { useUpdatePrompt } from '../useUpdatePrompt/useUpdatePrompt';

/** Offers to add the app to the home screen. Shown on the Home screen only. */
export function InstallCard() {
  const { mode, install, dismiss } = useInstallPrompt();
  if (mode === 'none') return null;
  return (
    <section className={styles.card} aria-label="Install the app">
      <p className={styles.text}>
        {mode === 'ios'
          ? 'Add Sudoku to your home screen to play full screen.'
          : 'Install Sudoku to play full screen and open it faster.'}
      </p>
      {mode === 'ios' && (
        <p className={styles.hint}>
          Tap the Share button in Safari, then choose Add to Home Screen.
        </p>
      )}
      <div className={styles.actions}>
        {mode === 'prompt' && (
          <button
            type="button"
            className={styles.primary}
            onClick={() => {
              install().catch(reportFailure('show the install prompt'));
            }}
          >
            Install
          </button>
        )}
        <button type="button" className={styles.secondary} onClick={dismiss}>
          {mode === 'ios' ? 'Got it' : 'Not now'}
        </button>
      </div>
    </section>
  );
}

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
