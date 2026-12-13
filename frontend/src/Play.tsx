import { disguisePuzzle, personalBests } from '@sudoku/shared';
import type { Difficulty, GameState, PersonalBests } from '@sudoku/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { fetchNewPuzzle, fetchPuzzleByNumber } from './api';
import { Completion } from './Completion';
import { Game } from './game/Game';
import type { GameProgress } from './game/Game';
import styles from './Play.module.css';
import { PLAYED_QUERY_KEY, playPath } from './Home';
import { LEVEL_INFO, parseDifficulty, randomSeed } from './levels';
import { usePlayedStore } from './played';
import { abandonedRecord, newRecord, useRecordStore } from './records';
import type { GameRecord, RecordStatus } from './records';
import { RECORDS_QUERY_KEY } from './Stats';
import { SAVED_GAME_VERSION, useGameStore } from './saved';
import type { GameStore, SavedGame } from './saved';

/** How long to wait after the last change before writing the game to storage. */
const SAVE_DELAY_MS = 400;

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
  const gameStore = useGameStore();
  const records = useRecordStore();

  const loaded = useQuery({
    // location.key makes every visit, including "New game" on the same URL, a fresh request.
    queryKey: ['puzzle', location.key, difficulty, number, seed],
    enabled: difficulty !== null,
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
    queryFn: async () => {
      const level = difficulty as Difficulty;
      // The same puzzle (and, for replays, the same disguise) picks up where the player left off.
      const saved = await gameStore.load();
      if (
        saved &&
        saved.difficulty === level &&
        (number === null || (saved.number === number && saved.seed === seed))
      ) {
        return {
          id: saved.id,
          number: saved.number,
          puzzle: saved.puzzle,
          solution: saved.solution,
          seed: saved.seed,
          repeatNotice: false,
          initialState: saved.state,
          elapsedMs: saved.elapsedMs,
          mistakes: saved.mistakes,
        };
      }
      const played = await store.list();
      const dto =
        number === null
          ? await fetchNewPuzzle(
              level,
              played.filter((entry) => entry.difficulty === level).map((entry) => entry.id),
            )
          : await fetchPuzzleByNumber(level, number);
      // A replay, or a repeat once the whole pool has been played, gets a fresh look.
      // Only once the new puzzle is in hand, so a failed request leaves the old game untouched.
      if (saved) {
        await records.add(abandonedRecord(saved));
        await gameStore.clear();
      }
      const repeat = played.some((entry) => entry.id === dto.id);
      const viewSeed = seed ?? (repeat ? randomSeed() : null);
      const view =
        viewSeed === null
          ? { puzzle: dto.givens, solution: dto.solution }
          : disguisePuzzle(dto.givens, dto.solution, viewSeed);
      return {
        id: dto.id,
        number: dto.number,
        puzzle: view.puzzle,
        solution: view.solution,
        seed: viewSeed,
        repeatNotice: repeat && seed === null,
        initialState: undefined,
        elapsedMs: 0,
        mistakes: 0,
      };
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

  return (
    <PlayGame
      key={`${location.key}-${loaded.data.id}`}
      difficulty={difficulty}
      data={loaded.data}
    />
  );
}

interface LoadedGame {
  id: string;
  number: number;
  puzzle: string;
  solution: string;
  seed: number | null;
  repeatNotice: boolean;
  initialState: GameState | undefined;
  elapsedMs: number;
  mistakes: number;
}

/** Saves the game shortly after each change, and straight away when the page is hidden or left. */
function useSaveGame(store: GameStore, meta: Omit<SavedGame, 'state' | 'elapsedMs' | 'mistakes'>) {
  const pending = useRef<SavedGame | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const metaRef = useRef(meta);
  useEffect(() => {
    metaRef.current = meta;
  });

  const flush = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    const game = pending.current;
    pending.current = null;
    if (game) void store.save(game);
  }, [store]);

  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHidden);
      flush();
    };
  }, [flush]);

  return useCallback(
    (state: GameState, progress: GameProgress & { failed: boolean }) => {
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
      if (state.status === 'solved' || progress.failed) {
        // A finished game is not offered for resume.
        pending.current = null;
        void store.clear();
        return;
      }
      pending.current = {
        ...metaRef.current,
        state,
        elapsedMs: progress.elapsedMs,
        mistakes: progress.mistakes,
      };
      timer.current = setTimeout(flush, SAVE_DELAY_MS);
    },
    [store, flush],
  );
}

function PlayGame({ difficulty, data }: { difficulty: Difficulty; data: LoadedGame }) {
  const navigate = useNavigate();
  const store = usePlayedStore();
  const gameStore = useGameStore();
  const records = useRecordStore();
  const queryClient = useQueryClient();
  const { id, number, puzzle, solution, seed, repeatNotice, initialState } = data;
  const { elapsedMs, mistakes } = data;
  const finish = async (status: RecordStatus, progress: GameProgress): Promise<GameRecord> => {
    const record = newRecord({ id, difficulty, number, ...progress }, status);
    await records.add(record);
    return record;
  };
  // Set once a win has been recorded; shows the completion screen in place of the board.
  const [result, setResult] = useState<{ record: GameRecord; bests: PersonalBests } | null>(null);

  const onStateChange = useSaveGame(gameStore, {
    schemaVersion: SAVED_GAME_VERSION,
    difficulty,
    id,
    number,
    seed,
    puzzle,
    solution,
  });

  const nextGame = (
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
        onClick={() => void navigate(playPath(difficulty, number, randomSeed()))}
      >
        Replay this puzzle
      </button>
    </div>
  );

  if (result) {
    return (
      <Completion
        record={result.record}
        bests={result.bests}
        onNewGame={() => void navigate(playPath(difficulty))}
        onReplay={() => void navigate(playPath(difficulty, number, randomSeed()))}
        onHome={() => void navigate('/')}
        onStats={() => void navigate('/stats')}
      />
    );
  }

  return (
    <>
      <Game
        puzzle={puzzle}
        solution={solution}
        initialState={initialState}
        initialElapsedMs={elapsedMs}
        initialMistakes={mistakes}
        onStateChange={onStateChange}
        heading={LEVEL_INFO[difficulty].label}
        caption={`Puzzle #${number}`}
        onHome={() => void navigate('/')}
        onSolved={(progress) => {
          void (async () => {
            // Judge the result against the games played before it, then record it.
            const previous = await records.list();
            const record = await finish('completed', progress);
            await store.add({ id, difficulty, number });
            await queryClient.invalidateQueries({ queryKey: PLAYED_QUERY_KEY });
            await queryClient.invalidateQueries({ queryKey: RECORDS_QUERY_KEY });
            setResult({ record, bests: personalBests(previous, record) });
          })();
        }}
        onFailed={(progress) => {
          void finish('failed', progress);
        }}
        solvedActions={nextGame}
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
