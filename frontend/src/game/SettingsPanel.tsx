import type { Settings } from '../settings/settings';
import styles from './SettingsPanel.module.css';

interface SettingsPanelProps {
  id: string;
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  onClose: () => void;
}

export function SettingsPanel({ id, settings, onChange, onClose }: SettingsPanelProps) {
  return (
    <div
      id={id}
      className={styles.panel}
      role="group"
      aria-label="Settings"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <label className={styles.option}>
        <input
          type="checkbox"
          checked={settings.peerHighlight}
          onChange={(event) => {
            onChange({ peerHighlight: event.target.checked });
          }}
        />
        <span>Highlight row, column and box</span>
      </label>
      <label className={styles.option}>
        <input
          type="checkbox"
          checked={settings.conflictHighlight}
          onChange={(event) => {
            onChange({ conflictHighlight: event.target.checked });
          }}
        />
        <span>Mark conflicts</span>
      </label>
      <label className={styles.option}>
        <input
          type="checkbox"
          checked={settings.digitFirst}
          onChange={(event) => {
            onChange({ digitFirst: event.target.checked });
          }}
        />
        <span>Digit-first input (pick a number, then tap cells)</span>
      </label>
      <label className={styles.option}>
        <input
          type="checkbox"
          checked={settings.clearPeerNotes}
          onChange={(event) => {
            onChange({ clearPeerNotes: event.target.checked });
          }}
        />
        <span>Clear matching notes when placing a digit</span>
      </label>
      <label className={styles.option}>
        <input
          type="checkbox"
          checked={settings.threeStrikes}
          onChange={(event) => {
            onChange({ threeStrikes: event.target.checked });
          }}
        />
        <span>Three strikes: the game ends after the third mistake</span>
      </label>
      <label className={styles.option}>
        <input
          type="checkbox"
          checked={settings.haptics}
          onChange={(event) => {
            onChange({ haptics: event.target.checked });
          }}
        />
        <span>Vibrate on a mistake</span>
      </label>
    </div>
  );
}
