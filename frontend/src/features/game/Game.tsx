import {
  APP_NAME,
  createGame,
  createSessionReducer,
  formatElapsed,
  getHighlights,
  HINT_LIMIT,
  hintTarget,
  remainingByDigit,
  STRIKE_LIMIT,
} from '@sudoku/shared';
import type { GameSession, GameState, SessionAction } from '@sudoku/shared';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useSettings } from '../settings/useSettings';
import { ActionBar } from './components/ActionBar';
import { Board } from './components/Board';
import styles from './Game.module.css';
import { actionForKey, actionForShortcut } from './logic/keys';
import { NumberPad } from './components/NumberPad';
import { SettingsPanel } from './components/SettingsPanel';
import { useStopwatch } from './logic/stopwatch';

/** What the player has done so far, handed to the save and record code. */
export interface GameProgress {
  elapsedMs: number;
  mistakes: number;
  hintsUsed: number;
}

interface GameProps {
  puzzle: string;
  /** The solution, used to tell a mistake from a correct digit. Without it no mistakes are counted. */
  solution?: string;
  /** Title shown in the header, e.g. "Hard #137". Defaults to the app name. */
  heading?: string;
  /** Small caption under the title, e.g. "Puzzle #137". Pass a non-breaking space to reserve the row. */
  caption?: string;
  /** Shows the empty board while a puzzle is being fetched: same layout, nothing to tap. */
  loading?: boolean;
  /** Resume from this state instead of starting `puzzle` afresh. */
  initialState?: GameState;
  /** Time already played when resuming. */
  initialElapsedMs?: number;
  /** Mistakes already made when resuming. */
  initialMistakes?: number;
  /**
   * Called with the new state after every change, once on mount, and as the clock ticks over to a
   * new second. `failed` is true once three strikes ended the game.
   */
  onStateChange?: (state: GameState, progress: GameProgress & { failed: boolean }) => void;
  onHome?: () => void;
  /** Opens the full settings screen from the in-game settings panel. */
  onOpenSettings?: () => void;
  /** Called once when the board becomes solved. */
  onSolved?: (progress: GameProgress) => void;
  /** Called once when the third mistake ends the game (only with the three-strikes setting on). */
  onFailed?: (progress: GameProgress) => void;
  /** Replaces the default "Play again" button on the solved panel. */
  solvedActions?: ReactNode;
  /** Shown on the game-over panel after three strikes. Defaults to `solvedActions`. */
  failedActions?: ReactNode;
}

const NO_CELLS: ReadonlySet<number> = new Set();

export function Game({
  puzzle,
  heading = APP_NAME,
  caption,
  loading = false,
  solution,
  initialState,
  initialElapsedMs = 0,
  initialMistakes = 0,
  onStateChange,
  onHome,
  onOpenSettings,
  onSolved,
  onFailed,
  solvedActions,
  failedActions,
}: GameProps) {
  // Without a solution nothing can be judged a mistake, so every digit is let through.
  const reducer = useMemo(() => createSessionReducer(solution ?? ''), [solution]);
  const [session, rawDispatch] = useReducer(reducer, undefined, (): GameSession => ({
    game: initialState ?? createGame(puzzle),
    mistakes: initialMistakes,
  }));
  const state = session.game;
  const mistakes = solution === undefined ? 0 : session.mistakes;
  const [settings, updateSettings] = useSettings();
  const [paused, setPaused] = useState(false);
  // The clock starts on the first interaction, or straight away when resuming a game already under way.
  const [started, setStarted] = useState(initialElapsedMs > 0);
  const dispatch = useCallback((action: SessionAction) => {
    setStarted(true);
    rawDispatch(action);
  }, []);

  const solved = state.status === 'solved';
  const [struckOut, setStruckOut] = useState(false);
  // Once struck out the game stays over, even if the setting is switched off afterwards.
  if (!struckOut && settings.threeStrikes && mistakes >= STRIKE_LIMIT && !solved) {
    setStruckOut(true);
  }
  const failed = struckOut && !solved;
  const over = solved || failed;

  const elapsedMs = useStopwatch(initialElapsedMs, started && !paused && !over && !loading);
  const progress = { elapsedMs, mistakes, hintsUsed: state.hintsUsed };
  const progressRef = useRef(progress);
  useEffect(() => {
    progressRef.current = progress;
  });
  const [pickedDigit, setPickedDigit] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const onSolvedRef = useRef(onSolved);
  useEffect(() => {
    onSolvedRef.current = onSolved;
  });
  const onFailedRef = useRef(onFailed);
  useEffect(() => {
    onFailedRef.current = onFailed;
  });
  const onStateChangeRef = useRef(onStateChange);
  useEffect(() => {
    onStateChangeRef.current = onStateChange;
  });
  useEffect(() => {
    onStateChangeRef.current?.(state, { elapsedMs, mistakes, hintsUsed: state.hintsUsed, failed });
  }, [state, elapsedMs, mistakes, failed]);

  useEffect(() => {
    if (solved) onSolvedRef.current?.(progressRef.current);
  }, [solved]);
  useEffect(() => {
    if (failed) onFailedRef.current?.(progressRef.current);
  }, [failed]);

  // A short buzz on each new mistake, where the device allows it.
  const lastMistakes = useRef(mistakes);
  useEffect(() => {
    if (mistakes > lastMistakes.current && settings.haptics && 'vibrate' in navigator) {
      navigator.vibrate(60);
    }
    lastMistakes.current = mistakes;
  }, [mistakes, settings.haptics]);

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
    [selected, activeDigit, clearPeers, dispatch],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (loading || paused || failed) return;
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
  }, [loading, paused, failed, dispatch]);

  // A short notice under the title row, for when a hint is refused.
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (notice === null) return;
    const id = setTimeout(() => {
      setNotice(null);
    }, 3000);
    return () => {
      clearTimeout(id);
    };
  }, [notice]);

  const hintsLeft = HINT_LIMIT - state.hintsUsed;
  const canHint = solution !== undefined && hintsLeft > 0 && !over && !paused && !loading;
  const onHint = () => {
    if (solution === undefined) return;
    const pick = Math.random();
    if (hintTarget(state, solution, pick) === null) {
      setNotice(selected === null ? 'No hint available' : 'Pick an empty or wrong cell');
      return;
    }
    setNotice(null);
    dispatch({ type: 'hint', pick });
    if (settings.haptics && 'vibrate' in navigator) navigator.vibrate(30);
  };

  const mistakeLabel =
    settings.threeStrikes && !over
      ? `Mistakes ${mistakes} of ${STRIKE_LIMIT}`
      : `${mistakes} ${mistakes === 1 ? 'mistake' : 'mistakes'}`;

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
          onOpenAll={onOpenSettings}
        />
      )}

      <div className={styles.boardArea} inert={loading} data-loading={loading || undefined}>
        <p
          className={styles.notesBanner}
          role="status"
          aria-hidden={!state.notesMode && notice === null}
          data-visible={state.notesMode || notice !== null}
        >
          {notice ?? 'Notes on'}
        </p>
        <div className={styles.boardStack}>
          <div className={styles.boardFrame} data-hidden={paused || undefined} inert={paused}>
            <Board
              cells={state.cells}
              selected={state.selected}
              focusDigit={focusDigit}
              highlights={highlights}
              onSelect={onCellSelect}
            />
          </div>
          {paused && (
            <button
              type="button"
              className={styles.pausedCover}
              onClick={() => {
                setPaused(false);
              }}
            >
              <span className={styles.pausedTitle}>Paused</span>
              <span>Tap to resume</span>
            </button>
          )}
        </div>
      </div>

      <section className={styles.controls} inert={loading}>
        {!over && (
          <div className={styles.status}>
            <p className={styles.statusItem} aria-label={`Time ${formatElapsed(elapsedMs)}`}>
              <span aria-hidden="true">{formatElapsed(elapsedMs)}</span>
            </p>
            <p className={styles.statusItem} data-warn={mistakes >= STRIKE_LIMIT - 1 || undefined}>
              {mistakeLabel}
            </p>
            <button
              type="button"
              className={styles.pauseButton}
              aria-pressed={paused}
              disabled={!started && !paused}
              onClick={() => {
                setPaused((current) => !current);
              }}
            >
              {paused ? 'Resume' : 'Pause'}
            </button>
          </div>
        )}
        {solved ? (
          <div role="status" className={styles.solved}>
            <p className={styles.solvedText}>Solved!</p>
            <p className={styles.solvedStats}>
              {formatElapsed(elapsedMs)} {'·'} {mistakeLabel}
            </p>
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
        ) : failed ? (
          <div role="alert" className={styles.solved}>
            <p className={styles.solvedText}>Game over</p>
            <p className={styles.solvedStats}>
              Three strikes {'·'} {formatElapsed(elapsedMs)}
            </p>
            {failedActions ?? solvedActions}
          </div>
        ) : (
          <div inert={paused} className={styles.pad} data-hidden={paused || undefined}>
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
              hintsLeft={hintsLeft}
              canHint={canHint}
              onHint={onHint}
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
          </div>
        )}
      </section>
    </main>
  );
}
