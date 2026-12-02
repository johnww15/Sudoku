import { disguisePuzzle } from '@sudoku/shared';
import type { Difficulty } from '@sudoku/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { fetchNewPuzzle, fetchPuzzleByNumber } from './api';
import { Game } from './game/Game';
import styles from './Play.module.css';
import { PLAYED_QUERY_KEY, playPath } from './Home';
import { LEVEL_INFO, parseDifficulty, randomSeed } from './levels';
import { usePlayedStore } from './played';

const EMPTY_BOARD = '0'.repeat(81);
const NBSP = ' ';

function positiveInt(value: string | null): number | null {
  if (value === null) return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : null;
}

export function Play() {
  const [params] = useSearchParams();
  const difficulty = parseDifficulty(params.get('difficulty'));
  const number = positiveInt(params.get('number'));
  const seed = positiveInt(params.get('seed'));
  const location = useLocation();
  const navigate = useNavigate();
  const store = usePlayedStore();
  const queryClient = useQueryClient();

  const loaded = useQuery({
    // location.key makes every visit, including "New game" on the same URL, a fresh request.
    queryKey: ['puzzle', location.key, difficulty, number, seed],
    enabled: difficulty !== null,
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
    queryFn: async () => {
      const level = difficulty as Difficulty;
      const played = await store.list();
      const dto =
        number === null
          ? await fetchNewPuzzle(
              level,
              played.filter((entry) => entry.difficulty === level).map((entry) => entry.id),
            )
          : await fetchPuzzleByNumber(level, number);
      // A replay, or a repeat once the whole pool has been played, gets a fresh look.
      const repeat = played.some((entry) => entry.id === dto.id);
      const viewSeed = seed ?? (repeat ? randomSeed() : null);
      const view =
        viewSeed === null
          ? { puzzle: dto.givens, solution: dto.solution }
          : disguisePuzzle(dto.givens, dto.solution, viewSeed);
      return { dto, puzzle: view.puzzle, repeatNotice: repeat && seed === null };
    },
  });

  if (difficulty === null) {
    return (
      <main className={styles.page}>
        <h1 className={styles.heading}>Unknown difficulty</h1>
        <button type="button" className={styles.primary} onClick={() => void navigate('/')}>
          Back to home
        </button>
      </main>
    );
  }

  if (loaded.isError) {
    return (
      <main className={styles.page} role="alert">
        <h1 className={styles.heading}>Couldn&rsquo;t load a puzzle</h1>
        <p className={styles.message}>
          {number !== null
            ? `Puzzle ${LEVEL_INFO[difficulty].label} #${number} wasn't found, or the connection dropped.`
            : 'Check your connection and try again.'}
        </p>
        <button type="button" className={styles.primary} onClick={() => void loaded.refetch()}>
          Try again
        </button>
        <button type="button" className={styles.secondary} onClick={() => void navigate('/')}>
          Back to home
        </button>
      </main>
    );
  }

  if (!loaded.data) {
    // Same layout as the finished game, so the board fills in without the page changing.
    return (
      <Game
        key={`loading-${location.key}`}
        puzzle={EMPTY_BOARD}
        heading={LEVEL_INFO[difficulty].label}
        caption={number === null ? NBSP : `Puzzle #${number}`}
        loading
        onHome={() => void navigate('/')}
      />
    );
  }

  const { dto, puzzle, repeatNotice } = loaded.data;
  return (
    <>
      <Game
        key={`${location.key}-${dto.id}`}
        puzzle={puzzle}
        heading={LEVEL_INFO[difficulty].label}
        caption={`Puzzle #${dto.number}`}
        onHome={() => void navigate('/')}
        onSolved={() => {
          void store
            .add({ id: dto.id, difficulty, number: dto.number })
            .then(() => queryClient.invalidateQueries({ queryKey: PLAYED_QUERY_KEY }));
        }}
        solvedActions={
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.primary}
              onClick={() => void navigate(playPath(difficulty))}
            >
              New game
            </button>
            <button
              type="button"
              className={styles.secondary}
              onClick={() => void navigate(playPath(difficulty, dto.number, randomSeed()))}
            >
              Replay this puzzle
            </button>
          </div>
        }
      />
      {repeatNotice && (
        <p role="status" className={styles.notice}>
          You&rsquo;ve played every {LEVEL_INFO[difficulty].label} puzzle, so this one is a repeat
          in disguise.
        </p>
      )}
    </>
  );
}
