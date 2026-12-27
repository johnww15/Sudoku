import { useState } from 'react';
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
import { Welcome } from '../../features/onboarding/Welcome/Welcome';
import { InstallSetting } from '../../features/pwa/InstallSetting/InstallSetting';
import { useSettings } from '../../features/settings/useSettings/useSettings';
import { ROUTES } from '../../constants/routes';
import styles from './SettingsPage.module.css';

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
  const [introducing, setIntroducing] = useState(false);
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

      <div className={styles.columns}>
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

        <section aria-labelledby="appearance-title" className={styles.section}>
          <h2 id="appearance-title" className={styles.heading}>
            Appearance
          </h2>
          <div className={styles.group}>
            <InstallSetting
              rowClassName={styles.field ?? ''}
              buttonClassName={styles.fieldButton ?? ''}
            />
            <div className={styles.field}>
              <span>Theme and font</span>
              <button
                type="button"
                className={styles.fieldButton}
                onClick={() => {
                  void navigate(ROUTES.appearance);
                }}
              >
                Change
              </button>
            </div>
            <div className={styles.field}>
              <span>Help</span>
              <span className={styles.buttons}>
                <button
                  type="button"
                  className={styles.fieldButton}
                  onClick={() => {
                    setIntroducing(true);
                  }}
                >
                  How to play
                </button>
                <button
                  type="button"
                  className={styles.fieldButton}
                  onClick={() => {
                    void navigate(ROUTES.about);
                  }}
                >
                  About
                </button>
              </span>
            </div>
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
      </div>

      {introducing && (
        <Welcome
          onClose={() => {
            setIntroducing(false);
          }}
        />
      )}
    </main>
  );
}
