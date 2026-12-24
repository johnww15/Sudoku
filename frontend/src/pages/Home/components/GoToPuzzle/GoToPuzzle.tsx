import { DIFFICULTY_ORDER } from '@sudoku/shared';
import type { Difficulty } from '@sudoku/shared';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { LEVEL_INFO } from '../../../../features/game/levels';
import styles from './GoToPuzzle.module.css';

interface GoToPuzzleProps {
  /** Called with a valid difficulty and puzzle number when the form is submitted. */
  onGo: (difficulty: Difficulty, number: number) => void;
  /** Leave the picker and return to the choices of game. */
  onBack: () => void;
}

/**
 * Jump straight to one puzzle by its number, as printed under the title during a game. It stands
 * in for the home screen's choices while it is open, and takes focus when it appears: the card
 * that opened it is gone by then.
 */
export function GoToPuzzle({ onGo, onBack }: GoToPuzzleProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [value, setValue] = useState('');
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    form.current?.focus();
  }, []);

  const number = Number(value);
  const valid = Number.isInteger(number) && number >= 1;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (valid) onGo(difficulty, number);
  };

  return (
    <form
      ref={form}
      tabIndex={-1}
      className={styles.goTo}
      aria-labelledby="go-to-puzzle-title"
      onSubmit={submit}
    >
      <h2 id="go-to-puzzle-title" className={styles.goTitle}>
        Go to puzzle
      </h2>

      <div className={styles.levels} role="radiogroup" aria-label="Difficulty">
        {DIFFICULTY_ORDER.map((level) => (
          <label key={level} className={styles.level} data-selected={level === difficulty}>
            <input
              type="radio"
              name="difficulty"
              className={styles.radio}
              value={level}
              checked={level === difficulty}
              onChange={() => {
                setDifficulty(level);
              }}
            />
            {LEVEL_INFO[level].label}
          </label>
        ))}
      </div>

      <div className={styles.row}>
        <button type="button" className={styles.back} onClick={onBack}>
          Back
        </button>
        <input
          className={styles.number}
          aria-label="Puzzle number"
          inputMode="numeric"
          placeholder="Puzzle number"
          value={value}
          onChange={(event) => {
            setValue(event.target.value.trim());
          }}
        />
        <button type="submit" className={styles.go} disabled={!valid}>
          Go
        </button>
      </div>
    </form>
  );
}
