import { useEffect, useRef } from 'react';
import styles from './Snackbar.module.css';

/** How long a snackbar stays before it closes itself. */
export const SNACKBAR_MS = 8000;

interface SnackbarProps {
  message: string;
  /** An optional button next to the message. Both props are needed for it to show. */
  actionLabel?: string;
  onAction?: () => void;
  onClose: () => void;
  durationMs?: number;
}

/** A short message that floats over the bottom of the screen, takes no layout space and can be closed. */
export function Snackbar({
  message,
  actionLabel,
  onAction,
  onClose,
  durationMs = SNACKBAR_MS,
}: SnackbarProps) {
  // The latest callback, so a parent re-rendering does not restart the countdown.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const timer = setTimeout(() => {
      close.current();
    }, durationMs);
    return () => {
      clearTimeout(timer);
    };
  }, [message, durationMs]);

  return (
    <div className={styles.snackbar} role="status">
      <p className={styles.message}>{message}</p>
      {actionLabel !== undefined && onAction && (
        <button type="button" className={styles.action} onClick={onAction}>
          {actionLabel}
        </button>
      )}
      <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
        ×
      </button>
    </div>
  );
}
