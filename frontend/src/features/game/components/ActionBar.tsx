import styles from './ActionBar.module.css';

interface ActionBarProps {
  notesMode: boolean;
  canUndo: boolean;
  canRedo: boolean;
  hintsLeft: number;
  canHint: boolean;
  onHint: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleNotes: () => void;
}

export function ActionBar({
  notesMode,
  canUndo,
  canRedo,
  hintsLeft,
  canHint,
  onHint,
  onUndo,
  onRedo,
  onToggleNotes,
}: ActionBarProps) {
  return (
    <div className={styles.bar} role="group" aria-label="Actions">
      <button type="button" className={styles.button} disabled={!canUndo} onClick={onUndo}>
        Undo
      </button>
      <button type="button" className={styles.button} disabled={!canRedo} onClick={onRedo}>
        Redo
      </button>
      <button
        type="button"
        className={styles.button}
        disabled={!canHint}
        aria-label={`Hint, ${hintsLeft} remaining`}
        onClick={onHint}
      >
        Hint <span className={styles.badge}>{hintsLeft}</span>
      </button>
      <button
        type="button"
        role="switch"
        aria-checked={notesMode}
        className={styles.switchRow}
        onClick={onToggleNotes}
      >
        <span>Notes</span>
        <span className={styles.track} aria-hidden="true">
          <span className={styles.thumb} />
        </span>
      </button>
    </div>
  );
}
