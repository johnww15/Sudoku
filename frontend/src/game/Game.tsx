import { APP_NAME, createGame, gameReducer, getHighlights, remainingByDigit } from '@sudoku/shared';
import type { GameState } from '@sudoku/shared';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useSettings } from '../settings/useSettings';
import { ActionBar } from './ActionBar';
import { Board } from './Board';
import styles from './Game.module.css';
import { actionForKey, actionForShortcut } from './keys';
import { NumberPad } from './NumberPad';
import { SettingsPanel } from './SettingsPanel';

interface GameProps {
  puzzle: string;
  /** Title shown in the header, e.g. "Hard #137". Defaults to the app name. */
  heading?: string;
  /** Small caption under the title, e.g. "Puzzle #137". Pass a non-breaking space to reserve the row. */
  caption?: string;
  /** Shows the empty board while a puzzle is being fetched: same layout, nothing to tap. */
  loading?: boolean;
  /** Resume from this state instead of starting `puzzle` afresh. */
  initialState?: GameState;
  /** Called with the new state after every change, and once on mount. */
  onStateChange?: (state: GameState) => void;
  onHome?: () => void;
  /** Called once when the board becomes solved. */
  onSolved?: () => void;
  /** Replaces the default "Play again" button on the solved panel. */
  solvedActions?: ReactNode;
}

const NO_CELLS: ReadonlySet<number> = new Set();

export function Game({
  puzzle,
  heading = APP_NAME,
  caption,
  loading = false,
  initialState,
  onStateChange,
  onHome,
  onSolved,
  solvedActions,
}: GameProps) {
  const [state, dispatch] = useReducer(
    gameReducer,
    undefined,
    () => initialState ?? createGame(puzzle),
  );
  const [settings, updateSettings] = useSettings();
  const [pickedDigit, setPickedDigit] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const onSolvedRef = useRef(onSolved);
  useEffect(() => {
    onSolvedRef.current = onSolved;
  });
  const onStateChangeRef = useRef(onStateChange);
  useEffect(() => {
    onStateChangeRef.current = onStateChange;
  });
  useEffect(() => {
    onStateChangeRef.current?.(state);
  }, [state]);

  const solved = state.status === 'solved';
  useEffect(() => {
    if (solved) onSolvedRef.current?.();
  }, [solved]);

  const selected = state.selected;
  const activeDigit = settings.digitFirst ? pickedDigit : null;
  const clearPeers = settings.clearPeerNotes;
  const selectedValue = state.selected === null ? 0 : (state.cells[state.selected]?.value ?? 0);
  const focusDigit = activeDigit ?? (selectedValue === 0 ? null : selectedValue);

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
      // Tapping the selected cell again clears the selection, and the highlights with it.
      // With a digit picked (digit-first), a tap places that digit instead.
      if (index === selected && activeDigit === null) {
        dispatch({ type: 'select', index: null });
        return;
      }
      dispatch({ type: 'select', index });
      if (activeDigit !== null) {
        dispatch({ type: 'enter', digit: activeDigit, clearPeerNotes: clearPeers });
      }
    },
    [selected, activeDigit, clearPeers],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (loading) return;
      const action =
        event.ctrlKey || event.metaKey || event.altKey
          ? actionForShortcut(event)
          : actionForKey(event.key);
      if (!action) return;
      event.preventDefault();
      dispatch(action);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [loading]);

  return (
    <main className={styles.game} aria-busy={loading || undefined}>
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

      <div className={styles.boardArea} inert={loading} data-loading={loading || undefined}>
        <p
          className={styles.notesBanner}
          aria-hidden={!state.notesMode}
          data-visible={state.notesMode}
        >
          Notes on
        </p>
        <Board
          cells={state.cells}
          selected={state.selected}
          focusDigit={focusDigit}
          highlights={highlights}
          onSelect={onCellSelect}
        />
      </div>

      <section className={styles.controls} inert={loading}>
        {state.status === 'solved' ? (
          <div role="status" className={styles.solved}>
            <p className={styles.solvedText}>Solved!</p>
            {solvedActions ?? (
              <button
                type="button"
                className={styles.again}
                onClick={() => {
                  dispatch({ type: 'reset' });
                }}
              >
                Play again
              </button>
            )}
          </div>
        ) : (
          <>
            <NumberPad
              remaining={remaining}
              activeDigit={activeDigit}
              digitFirst={settings.digitFirst}
              onDigit={(digit) => {
                if (settings.digitFirst) {
                  setPickedDigit((current) => (current === digit ? null : digit));
                } else {
                  dispatch({ type: 'enter', digit, clearPeerNotes: clearPeers });
                }
              }}
              onErase={() => {
                dispatch({ type: 'erase' });
              }}
            />
            <ActionBar
              notesMode={state.notesMode}
              canUndo={state.past.length > 0}
              canRedo={state.future.length > 0}
              onUndo={() => {
                dispatch({ type: 'undo' });
              }}
              onRedo={() => {
                dispatch({ type: 'redo' });
              }}
              onToggleNotes={() => {
                dispatch({ type: 'toggleNotesMode' });
              }}
            />
          </>
        )}
      </section>
    </main>
  );
}
