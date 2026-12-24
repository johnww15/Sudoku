import { DIFFICULTY_ORDER } from '@sudoku/shared';
import type { Difficulty } from '@sudoku/shared';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { LEVEL_INFO } from '../../../../features/game/levels';
import styles from './GoToPuzzle.module.css';

interface GoToPuzzleProps {
  /** Called with a valid difficulty and puzzle number when the form is submitted. */
  onGo: (difficulty: Difficulty, number: number) => void;
}

/** Jump straight to one puzzle by its number, as printed under the title during a game. */
export function GoToPuzzle({ onGo }: GoToPuzzleProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [value, setValue] = useState('');
  const number = Number(value);
  const valid = Number.isInteger(number) && number >= 1;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (valid) onGo(difficulty, number);
  };

  return (
    <form className={styles.goTo} onSubmit={submit}>
      <label className={styles.goLabel}>
        Go to puzzle
        <span className={styles.goFields}>
          <select
            className={styles.goSelect}
            aria-label="Difficulty"
            value={difficulty}
            onChange={(event) => {
              setDifficulty(event.target.value as Difficulty);
            }}
          >
            {DIFFICULTY_ORDER.map((level) => (
              <option key={level} value={level}>
                {LEVEL_INFO[level].label}
              </option>
            ))}
          </select>
          <input
            className={styles.goInput}
            aria-label="Puzzle number"
            inputMode="numeric"
            placeholder="#"
            value={value}
            onChange={(event) => {
              setValue(event.target.value.trim());
            }}
          />
          <button type="submit" className={styles.goButton} disabled={!valid}>
            Go
          </button>
        </span>
      </label>
    </form>
  );
}
