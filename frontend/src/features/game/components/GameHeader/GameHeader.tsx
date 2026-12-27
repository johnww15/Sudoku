import styles from './GameHeader.module.css';

interface GameHeaderProps {
  heading: string;
  caption?: string;
  settingsOpen: boolean;
  onHome?: () => void;
  onToggleSettings: () => void;
}

export function GameHeader({
  heading,
  caption,
  settingsOpen,
  onHome,
  onToggleSettings,
}: GameHeaderProps) {
  return (
    <header className={styles.header}>
      {onHome && (
        <button type="button" className={styles.homeButton} onClick={onHome}>
          Home
        </button>
      )}
      <div className={styles.titleBlock}>
        <h1 className={styles.title}>{heading}</h1>
        {caption !== undefined && <p className={styles.caption}>{caption}</p>}
      </div>
      <button
        type="button"
        className={styles.settingsButton}
        aria-expanded={settingsOpen}
        aria-controls="settings-panel"
        onClick={onToggleSettings}
      >
        Settings
      </button>
    </header>
  );
}
