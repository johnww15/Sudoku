import {
  createGame,
  FONT_IDS,
  FONTS,
  getHighlights,
  PALETTE_IDS,
  PALETTES,
  rewardFor,
  SAMPLE_PUZZLE,
  THEME_SETTINGS,
  THEMES,
} from '@sudoku/shared';
import type { FontId, PaletteId, ThemeSetting } from '@sudoku/shared';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';
import { ACHIEVEMENTS_QUERY_KEY } from '../../constants/queryKeys';
import { ROUTES } from '../../constants/routes';
import { unlockedCodes, useAchievementStore } from '../../features/achievements/store';
import { Board } from '../../features/game/components/Board/Board';
import { useSettings } from '../../features/settings/useSettings/useSettings';
import styles from './Appearance.module.css';

const THEME_LABEL = (theme: ThemeSetting) => (theme === 'system' ? 'System' : THEMES[theme].label);

// A board showing everything a choice changes: given and player digits, and each highlight.
const cells = createGame(SAMPLE_PUZZLE.puzzle).cells.map((cell, index) =>
  index === 2 ? { ...cell, value: 4 } : cell,
);
const highlights = getHighlights(cells, 0);

/** Theme, palette and font, each applied as soon as it is picked. */
export function Appearance() {
  const navigate = useNavigate();
  const location = useLocation();
  const [settings, update] = useSettings();
  const store = useAchievementStore();
  const data = useQuery({ queryKey: ACHIEVEMENTS_QUERY_KEY, queryFn: () => store.load() }).data;
  const unlocked = data ? unlockedCodes(data) : new Set<string>();
  // A direct visit has nothing to go back to, so Back goes to the settings instead.
  const goBack = () => {
    if (location.key === 'default') void navigate(ROUTES.settings);
    else void navigate(-1);
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={goBack}>
          Back
        </button>
        <h1 className={styles.title}>Appearance</h1>
      </header>

      {/* Only for looking at: nothing in it can be focused or pressed. */}
      <div className={styles.preview} aria-hidden="true" inert>
        <Board
          cells={cells}
          selected={0}
          focusDigit={null}
          highlights={highlights}
          onSelect={() => {}}
        />
      </div>

      <div className={styles.group}>
        <label className={styles.field}>
          <span>Theme</span>
          <select
            className={styles.select}
            value={settings.theme}
            onChange={(event) => {
              update({ theme: event.target.value as ThemeSetting });
            }}
          >
            {THEME_SETTINGS.map((theme) => (
              <option key={theme} value={theme}>
                {THEME_LABEL(theme)}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span>Colours</span>
          <select
            className={styles.select}
            value={settings.palette}
            onChange={(event) => {
              update({ palette: event.target.value as PaletteId });
            }}
          >
            {PALETTE_IDS.map((id) => {
              const reward = rewardFor('palette', id);
              // A palette already in use stays selectable while the unlocks load.
              const locked =
                reward !== undefined && !unlocked.has(reward.code) && settings.palette !== id;
              return (
                <option key={id} value={id} disabled={locked}>
                  {locked
                    ? `${PALETTES[id].label}: locked. ${reward.description}`
                    : PALETTES[id].label}
                </option>
              );
            })}
          </select>
        </label>
        <label className={styles.field}>
          <span>Font</span>
          <select
            className={styles.select}
            value={settings.font}
            onChange={(event) => {
              update({ font: event.target.value as FontId });
            }}
          >
            {FONT_IDS.map((id) => (
              <option key={id} value={id}>
                {FONTS[id].label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </main>
  );
}
