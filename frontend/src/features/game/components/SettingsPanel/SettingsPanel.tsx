import { useEffect } from 'react';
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
  // Listens ahead of the game's own keys, so Escape closes the panel wherever focus is.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onClose();
      document.querySelector<HTMLElement>(`[aria-controls="${id}"]`)?.focus();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [id, onClose]);

  return (
    <div id={id} className={styles.panel} role="group" aria-label="Settings">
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
