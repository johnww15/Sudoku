import { APP_NAME, createGame, gameReducer, getHighlights, remainingByDigit } from '@sudoku/shared';
import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { useSettings } from '../settings/useSettings';
import { Board } from './Board';
import styles from './Game.module.css';
import { actionForKey } from './keys';
import { NumberPad } from './NumberPad';
import { SettingsPanel } from './SettingsPanel';

interface GameProps {
  puzzle: string;
}

const NO_CELLS: ReadonlySet<number> = new Set();

export function Game({ puzzle }: GameProps) {
  const [state, dispatch] = useReducer(gameReducer, puzzle, createGame);
  const [settings, updateSettings] = useSettings();
  const [pickedDigit, setPickedDigit] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const activeDigit = settings.digitFirst ? pickedDigit : null;

  const highlights = useMemo(() => {
    const all = getHighlights(state.cells, state.selected, activeDigit);
    return {
      sameDigit: all.sameDigit,
      peers: settings.peerHighlight ? all.peers : NO_CELLS,
      conflicts: settings.conflictHighlight ? all.conflicts : NO_CELLS,
    };
  }, [
    state.cells,
    state.selected,
    activeDigit,
    settings.peerHighlight,
    settings.conflictHighlight,
  ]);

  const remaining = useMemo(() => remainingByDigit(state.cells), [state.cells]);

  const onCellSelect = useCallback(
    (index: number) => {
      dispatch({ type: 'select', index });
      if (activeDigit !== null) dispatch({ type: 'enter', digit: activeDigit });
    },
    [activeDigit],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const action = actionForKey(event.key);
      if (!action) return;
      event.preventDefault();
      dispatch(action);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <main className={styles.game}>
      <header className={styles.header}>
        <h1 className={styles.title}>{APP_NAME}</h1>
        <button
          type="button"
          className={styles.settingsButton}
          aria-expanded={settingsOpen}
          aria-controls="settings-panel"
          onClick={() => {
            setSettingsOpen((open) => !open);
          }}
        >
          Settings
        </button>
      </header>

      {settingsOpen && (
        <SettingsPanel
          id="settings-panel"
          settings={settings}
          onChange={updateSettings}
          onClose={() => {
            setSettingsOpen(false);
          }}
        />
      )}

      <div className={styles.boardArea}>
        <Board
          cells={state.cells}
          selected={state.selected}
          highlights={highlights}
          onSelect={onCellSelect}
        />
      </div>

      <section className={styles.controls}>
        {state.status === 'solved' ? (
          <div role="status" className={styles.solved}>
            <p className={styles.solvedText}>Solved!</p>
            <button
              type="button"
              className={styles.again}
              onClick={() => {
                dispatch({ type: 'reset' });
              }}
            >
              Play again
            </button>
          </div>
        ) : (
          <NumberPad
            remaining={remaining}
            activeDigit={activeDigit}
            digitFirst={settings.digitFirst}
            onDigit={(digit) => {
              if (settings.digitFirst) {
                setPickedDigit((current) => (current === digit ? null : digit));
              } else {
                dispatch({ type: 'enter', digit });
              }
            }}
            onErase={() => {
              dispatch({ type: 'erase' });
            }}
          />
        )}
      </section>
    </main>
  );
}
