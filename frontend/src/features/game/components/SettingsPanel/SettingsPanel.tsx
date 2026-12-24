import { GameplayOptions } from '../../../settings/GameplayOptions/GameplayOptions';
import type { Settings } from '../../../settings/settings/settings';
import styles from './SettingsPanel.module.css';

interface SettingsPanelProps {
  id: string;
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  onClose: () => void;
  /** Opens the full settings screen (themes, display options). Hidden when not provided. */
  onOpenAll?: () => void;
}

export function SettingsPanel({ id, settings, onChange, onClose, onOpenAll }: SettingsPanelProps) {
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
      <GameplayOptions
        settings={settings}
        onChange={onChange}
        optionClassName={styles.option ?? ''}
        inputClassName={styles.optionInput ?? ''}
      />
      {onOpenAll && (
        <button type="button" className={styles.more} onClick={onOpenAll}>
          Theme and display settings
        </button>
      )}
    </div>
  );
}
