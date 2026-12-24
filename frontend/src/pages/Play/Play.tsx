import { disguisePuzzle, personalBests } from '@sudoku/shared';
import type { Difficulty, GameState, PersonalBests } from '@sudoku/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import type { AchievementDefinition } from '@sudoku/shared';
import { useAchievements } from '../../features/achievements/AchievementsContext';
import { fetchNewPuzzle, fetchPuzzleByNumber } from '../../api/api';
import { Completion } from '../Completion/Completion';
import { Game } from '../../features/game/Game/Game';
import type { GameProgress } from '../../types/game';
import styles from './Play.module.css';
import { RECORDS_QUERY_KEY } from '../../constants/queryKeys';
import { playPath, ROUTES } from '../../constants/routes';
import { LEVEL_INFO, parseDifficulty, randomSeed } from '../../features/game/levels';
import {
  abandonedRecord,
  newRecord,
  playedPuzzles,
  useRecordStore,
} from '../../features/persistence/records/records';
import type { GameRecord, RecordStatus } from '../../features/persistence/records/records';
import { SAVED_GAME_VERSION, useGameStore } from '../../features/persistence/saved/saved';
import { useSaveGame } from '../../features/persistence/useSaveGame/useSaveGame';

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
  const gameStore = useGameStore();
  const records = useRecordStore();
  const achievements = useAchievements();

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
      const played = playedPuzzles(await records.list());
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
        await achievements.report({ type: 'game_abandoned' });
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
        <button type="button" className={styles.primary} onClick={() => void navigate(ROUTES.home)}>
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
        <button
          type="button"
          className={styles.secondary}
          onClick={() => void navigate(ROUTES.home)}
        >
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
        onHome={() => void navigate(ROUTES.home)}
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

function PlayGame({ difficulty, data }: { difficulty: Difficulty; data: LoadedGame }) {
  const navigate = useNavigate();
  const gameStore = useGameStore();
  const records = useRecordStore();
  const queryClient = useQueryClient();
  const achievements = useAchievements();
  const { id, number, puzzle, solution, seed, repeatNotice, initialState } = data;
  const { elapsedMs, mistakes } = data;
  const finish = async (status: RecordStatus, progress: GameProgress): Promise<GameRecord> => {
    const record = newRecord({ id, difficulty, number, ...progress }, status);
    await records.add(record);
    return record;
  };
  // Set once a win has been recorded; shows the completion screen in place of the board.
  const [result, setResult] = useState<{
    record: GameRecord;
    bests: PersonalBests;
    unlocked: AchievementDefinition[];
  } | null>(null);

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
        unlocked={result.unlocked}
        onNewGame={() => void navigate(playPath(difficulty))}
        onReplay={() => void navigate(playPath(difficulty, number, randomSeed()))}
        onHome={() => void navigate(ROUTES.home)}
        onStats={() => void navigate(ROUTES.stats)}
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
        onHome={() => void navigate(ROUTES.home)}
        onOpenSettings={() => void navigate(ROUTES.settings)}
        onSolved={(progress) => {
          void (async () => {
            // Judge the result against the games played before it, then record it.
            const previous = await records.list();
            const record = await finish('completed', progress);
            await queryClient.invalidateQueries({ queryKey: RECORDS_QUERY_KEY });
            const unlocked = await achievements.report({ type: 'game_completed' }, record.id);
            setResult({ record, bests: personalBests(previous, record), unlocked });
          })();
        }}
        onFailed={(progress) => {
          void finish('failed', progress).then(() =>
            achievements.report({ type: 'game_abandoned' }),
          );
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
