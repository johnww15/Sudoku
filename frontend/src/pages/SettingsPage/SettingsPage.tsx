import { THEME_SETTINGS, THEMES } from '@sudoku/shared';
import type { ThemeSetting } from '@sudoku/shared';
import { useLocation, useNavigate } from 'react-router';
import { GameplayOptions } from '../../features/settings/GameplayOptions/GameplayOptions';
import {
  BOARD_SCALES,
  DIGIT_SCALES,
  MOTION_SETTINGS,
} from '../../features/settings/settings/settings';
import type {
  BoardScale,
  DigitScale,
  MotionSetting,
} from '../../features/settings/settings/settings';
import { useSettings } from '../../features/settings/useSettings/useSettings';
import { ROUTES } from '../../constants/routes';
import styles from './SettingsPage.module.css';

const THEME_LABEL: Record<ThemeSetting, string> = {
  system: 'System',
  light: THEMES.light.label,
  dark: THEMES.dark.label,
  'high-contrast': THEMES['high-contrast'].label,
  amoled: THEMES.amoled.label,
};
const BOARD_LABEL: Record<BoardScale, string> = { compact: 'Compact', standard: 'Standard' };
const DIGIT_LABEL: Record<DigitScale, string> = {
  small: 'Small',
  standard: 'Standard',
  large: 'Large',
};
const MOTION_LABEL: Record<MotionSetting, string> = {
  system: 'Follow my device',
  reduce: 'Reduce motion',
  full: 'Allow motion',
};

export function SettingsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [settings, update] = useSettings();
  // A direct visit has nothing to go back to, so Back goes home instead.
  const goBack = () => {
    if (location.key === 'default') void navigate(ROUTES.home);
    else void navigate(-1);
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={goBack}>
          Back
        </button>
        <h1 className={styles.title}>Settings</h1>
      </header>

      <section aria-labelledby="appearance-title" className={styles.section}>
        <h2 id="appearance-title" className={styles.heading}>
          Appearance
        </h2>
        <fieldset className={styles.group}>
          <legend className={styles.legend}>Theme</legend>
          {THEME_SETTINGS.map((theme) => (
            <label key={theme} className={styles.option}>
              <input
                className={styles.optionInput}
                type="radio"
                name="theme"
                value={theme}
                checked={settings.theme === theme}
                onChange={() => {
                  update({ theme });
                }}
              />
              <span>{THEME_LABEL[theme]}</span>
            </label>
          ))}
        </fieldset>
      </section>

      <section aria-labelledby="gameplay-title" className={styles.section}>
        <h2 id="gameplay-title" className={styles.heading}>
          Gameplay
        </h2>
        <div className={styles.group}>
          <GameplayOptions
            settings={settings}
            onChange={update}
            optionClassName={styles.option ?? ''}
            inputClassName={styles.optionInput ?? ''}
          />
        </div>
      </section>

      <section aria-labelledby="display-title" className={styles.section}>
        <h2 id="display-title" className={styles.heading}>
          Display
        </h2>
        <div className={styles.group}>
          <label className={styles.field}>
            <span>Board size</span>
            <select
              className={styles.fieldSelect}
              value={settings.boardScale}
              onChange={(event) => {
                update({ boardScale: event.target.value as BoardScale });
              }}
            >
              {BOARD_SCALES.map((scale) => (
                <option key={scale} value={scale}>
                  {BOARD_LABEL[scale]}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            <span>Digit size</span>
            <select
              className={styles.fieldSelect}
              value={settings.digitScale}
              onChange={(event) => {
                update({ digitScale: event.target.value as DigitScale });
              }}
            >
              {DIGIT_SCALES.map((scale) => (
                <option key={scale} value={scale}>
                  {DIGIT_LABEL[scale]}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.option}>
            <input
              className={styles.optionInput}
              type="checkbox"
              checked={settings.leftHanded}
              onChange={(event) => {
                update({ leftHanded: event.target.checked });
              }}
            />
            <span>Left-handed layout</span>
          </label>
          <label className={styles.field}>
            <span>Motion</span>
            <select
              className={styles.fieldSelect}
              value={settings.motion}
              onChange={(event) => {
                update({ motion: event.target.value as MotionSetting });
              }}
            >
              {MOTION_SETTINGS.map((motion) => (
                <option key={motion} value={motion}>
                  {MOTION_LABEL[motion]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>
    </main>
  );
}
