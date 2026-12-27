import { APP_NAME } from '@sudoku/shared';
import { useLocation, useNavigate } from 'react-router';
import { ROUTES } from '../../constants/routes';
import styles from './About.module.css';

export function About() {
  const navigate = useNavigate();
  const location = useLocation();
  const goBack = () => {
    if (location.key === 'default') void navigate(ROUTES.settings);
    else void navigate(-1);
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={goBack}>
          Back
        </button>
        <h1 className={styles.title}>About</h1>
      </header>

      <p className={styles.version}>
        {APP_NAME} version {__APP_VERSION__}
      </p>

      <h2 className={styles.heading}>Hints and difficulty</h2>
      <p>
        Each game has three hints. A hint fills the selected cell, or one that can be worked out.
      </p>
      <p>
        Difficulty is set by the techniques a puzzle needs, not by how many numbers it starts with.
        Easy needs only simple elimination; Insane needs triples, wings and fish.
      </p>

      <h2 className={styles.heading}>Privacy</h2>
      <p>You can play without an account, and then your games and settings stay on this device.</p>
      <p>
        With an account we store your username, a scrambled form of your password, your games,
        achievements, settings, time zone and the browser you signed in with. We never ask for an
        email address, and there is no tracking or advertising. Our hosting provider keeps ordinary
        server logs.
      </p>
      <p>You can export or delete all of it from the Account screen.</p>
    </main>
  );
}
