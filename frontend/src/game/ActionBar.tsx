import styles from './ActionBar.module.css';

interface ActionBarProps {
  notesMode: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onToggleNotes: () => void;
  onAutoNotes: () => void;
}

export function ActionBar({
  notesMode,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onToggleNotes,
  onAutoNotes,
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
        className={`${styles.button} ${notesMode ? styles.on : ''}`}
        aria-pressed={notesMode}
        onClick={onToggleNotes}
      >
        Notes {notesMode ? 'on' : 'off'}
      </button>
      <button type="button" className={styles.button} onClick={onAutoNotes}>
        Auto notes
      </button>
    </div>
  );
}
