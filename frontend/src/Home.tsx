import { DIFFICULTY_ORDER } from '@sudoku/shared';
import type { Difficulty } from '@sudoku/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { ApiStatus } from './ApiStatus';
import styles from './Home.module.css';
import { LEVEL_INFO, randomSeed } from './levels';
import { usePlayedStore } from './played';

export const PLAYED_QUERY_KEY = ['played'] as const;

export function playPath(difficulty: Difficulty, number?: number, seed?: number): string {
  const params = new URLSearchParams({ difficulty });
  if (number !== undefined) params.set('number', String(number));
  if (seed !== undefined) params.set('seed', String(seed));
  return `/play?${params.toString()}`;
}

export function Home() {
  const navigate = useNavigate();
  const store = usePlayedStore();
  const played = useQuery({ queryKey: PLAYED_QUERY_KEY, queryFn: () => store.list() });
  const last = played.data?.at(-1);

  const [goDifficulty, setGoDifficulty] = useState<Difficulty>('easy');
  const [goNumber, setGoNumber] = useState('');
  const number = Number(goNumber);
  const numberValid = Number.isInteger(number) && number >= 1;

  const onGo = (event: FormEvent) => {
    event.preventDefault();
    if (!numberValid) return;
    const seen = played.data?.some(
      (entry) => entry.difficulty === goDifficulty && entry.number === number,
    );
    void navigate(playPath(goDifficulty, number, seen ? randomSeed() : undefined));
  };

  return (
    <main className={styles.home}>
      <h1 className={styles.title}>Sudoku</h1>
      <p className={styles.lead}>Choose a difficulty</p>

      <ul className={styles.levels}>
        {DIFFICULTY_ORDER.map((level) => (
          <li key={level}>
            <button
              type="button"
              className={styles.level}
              onClick={() => void navigate(playPath(level))}
            >
              <span className={styles.levelName}>{LEVEL_INFO[level].label}</span>
              <span className={styles.levelBlurb}>{LEVEL_INFO[level].blurb}</span>
            </button>
          </li>
        ))}
      </ul>

      {last && (
        <button
          type="button"
          className={styles.secondary}
          onClick={() => void navigate(playPath(last.difficulty, last.number, randomSeed()))}
        >
          Play again: {LEVEL_INFO[last.difficulty].label} #{last.number}
        </button>
      )}

      <form className={styles.goTo} onSubmit={onGo}>
        <label className={styles.goLabel}>
          Go to puzzle
          <span className={styles.goFields}>
            <select
              aria-label="Difficulty"
              value={goDifficulty}
              onChange={(event) => {
                setGoDifficulty(event.target.value as Difficulty);
              }}
            >
              {DIFFICULTY_ORDER.map((level) => (
                <option key={level} value={level}>
                  {LEVEL_INFO[level].label}
                </option>
              ))}
            </select>
            <input
              aria-label="Puzzle number"
              inputMode="numeric"
              placeholder="#"
              value={goNumber}
              onChange={(event) => {
                setGoNumber(event.target.value.trim());
              }}
            />
            <button type="submit" disabled={!numberValid}>
              Go
            </button>
          </span>
        </label>
      </form>

      <ApiStatus />
    </main>
  );
}
