import { APP_NAME, createGame, gameReducer } from '@sudoku/shared';
import { useEffect, useReducer } from 'react';
import { Board } from './Board';
import styles from './Game.module.css';
import { actionForKey } from './keys';
import { NumberPad } from './NumberPad';

interface GameProps {
  puzzle: string;
}

export function Game({ puzzle }: GameProps) {
  const [state, dispatch] = useReducer(gameReducer, puzzle, createGame);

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
      </header>

      <div className={styles.boardArea}>
        <Board
          cells={state.cells}
          selected={state.selected}
          onSelect={(index) => {
            dispatch({ type: 'select', index });
          }}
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
            onDigit={(digit) => {
              dispatch({ type: 'enter', digit });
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
