import styles from './ActionBar.module.css';

interface ActionBarProps {
  notesMode: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onToggleNotes: () => void;
}

export function ActionBar({
  notesMode,
  canUndo,
  canRedo,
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
