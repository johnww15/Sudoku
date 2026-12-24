import type { Settings } from '../settings/settings';

type GameplayKey =
  | 'peerHighlight'
  | 'conflictHighlight'
  | 'digitFirst'
  | 'clearPeerNotes'
  | 'threeStrikes'
  | 'haptics';

const OPTIONS: readonly { key: GameplayKey; label: string }[] = [
  { key: 'peerHighlight', label: 'Highlight row, column and box' },
  { key: 'conflictHighlight', label: 'Mark conflicts' },
  { key: 'digitFirst', label: 'Digit-first input (pick a number, then tap cells)' },
  { key: 'clearPeerNotes', label: 'Clear matching notes when placing a digit' },
  { key: 'threeStrikes', label: 'Three strikes: the game ends after the third mistake' },
  { key: 'haptics', label: 'Vibrate on a mistake' },
];

interface GameplayOptionsProps {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  /** Class for each option's label, so the settings page and the in-game panel can look different. */
  optionClassName: string;
  /** Class for each checkbox itself, so its size and focus ring are set by a class, not an element selector. */
  inputClassName: string;
}

/** The gameplay checkboxes, shared by the settings screen and the in-game panel. */
export function GameplayOptions({
  settings,
  onChange,
  optionClassName,
  inputClassName,
}: GameplayOptionsProps) {
  return (
    <>
      {OPTIONS.map(({ key, label }) => (
        <label key={key} className={optionClassName}>
          <input
            className={inputClassName}
            type="checkbox"
            checked={settings[key]}
            onChange={(event) => {
              onChange({ [key]: event.target.checked });
            }}
          />
          <span>{label}</span>
        </label>
      ))}
    </>
  );
}
