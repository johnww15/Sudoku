import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import styles from './ErrorBoundary.module.css';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Where "Home" goes. Defaults to the site root; tests pass their own. */
  onHome?: () => void;
}

interface ErrorBoundaryState {
  failed: boolean;
}

/**
 * Catches an error thrown while rendering so the player sees a way out instead of a blank page.
 * A game in progress is saved as the player goes, so reloading normally brings it back.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('The app crashed while rendering:', error.message, info.componentStack);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    const goHome = this.props.onHome ?? (() => window.location.assign('/'));
    return (
      <main className={styles.page} role="alert">
        <h1 className={styles.title}>Something went wrong</h1>
        <p className={styles.message}>
          The page hit an unexpected problem. A game in progress is saved, so reloading should bring
          it back.
        </p>
        <button
          type="button"
          className={styles.primary}
          onClick={() => {
            window.location.reload();
          }}
        >
          Reload
        </button>
        <button type="button" className={styles.secondary} onClick={goHome}>
          Home
        </button>
      </main>
    );
  }
}
