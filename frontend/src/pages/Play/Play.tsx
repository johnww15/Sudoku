import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { Game } from '../../features/game/Game/Game';
import { useFinishGame } from '../../features/game/hooks/useFinishGame/useFinishGame';
import { useLoadedPuzzle } from '../../features/game/hooks/useLoadedPuzzle/useLoadedPuzzle';
import type { LoadedGame } from '../../features/game/logic/startGame/startGame';
import { LEVEL_INFO, parseDifficulty, randomSeed } from '../../features/game/levels';
import { SAVED_GAME_VERSION, useGameStore } from '../../features/persistence/saved/saved';
import { useSaveGame } from '../../features/persistence/useSaveGame/useSaveGame';
import { playPath, ROUTES } from '../../constants/routes';
import { useOnline } from '../../hooks/useOnline/useOnline';
import type { Difficulty } from '@sudoku/shared';
import { Completion } from '../Completion/Completion';
import { PuzzleError } from './PuzzleError/PuzzleError';
import styles from './Play.module.css';

const EMPTY_BOARD = '0'.repeat(81);
/** Reserves the caption row while loading, so the board does not jump when the title arrives. */
const NBSP = ' ';

function positiveInt(value: string | null): number | null {
  if (value === null) return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : null;
}

/** The Play screen: loads a puzzle from the URL, then hands it to the game. */
export function Play() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const difficulty = parseDifficulty(params.get('difficulty'));
  const number = positiveInt(params.get('number'));
  const seed = positiveInt(params.get('seed'));
  const loaded = useLoadedPuzzle({ difficulty, number, seed });
  const online = useOnline();

  if (difficulty === null) {
    return <PuzzleError title="Unknown difficulty" />;
  }

  if (loaded.isError) {
    return (
      <PuzzleError
        title="Couldn’t load a puzzle"
        message={
          number !== null
            ? `Puzzle ${LEVEL_INFO[difficulty].label} #${number} wasn't found, or the connection dropped.`
            : online
              ? 'Check your connection and try again.'
              : `You're offline with no saved ${LEVEL_INFO[difficulty].label} puzzles left. Reconnect to get more.`
        }
        onRetry={() => {
          // A second failure needs no handling of its own: the query records it and this same
          // screen is what the player sees.
          loaded.refetch().catch(() => {});
        }}
      />
    );
  }

  if (!loaded.data) {
    // The same layout as the finished game, so the board fills in without the page changing.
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

  // Keyed by visit and puzzle, so "New game" resets the board instead of reusing its state.
  return (
    <PlayGame
      key={`${location.key}-${loaded.data.id}`}
      difficulty={difficulty}
      data={loaded.data}
    />
  );
}

function PlayGame({ difficulty, data }: { difficulty: Difficulty; data: LoadedGame }) {
  const navigate = useNavigate();
  const gameStore = useGameStore();
  const { id, number, puzzle, solution, seed, repeatNotice, initialState } = data;
  const { result, onSolved, onFailed } = useFinishGame({ id, difficulty, number });

  const onStateChange = useSaveGame(gameStore, {
    schemaVersion: SAVED_GAME_VERSION,
    difficulty,
    id,
    number,
    seed,
    puzzle,
    solution,
  });

  const newGame = () => void navigate(playPath(difficulty));
  const replay = () => void navigate(playPath(difficulty, number, randomSeed()));
  const home = () => void navigate(ROUTES.home);

  if (result) {
    return (
      <Completion
        record={result.record}
        bests={result.bests}
        unlocked={result.unlocked}
        onNewGame={newGame}
        onReplay={replay}
        onHome={home}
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
        initialElapsedMs={data.elapsedMs}
        initialMistakes={data.mistakes}
        onStateChange={onStateChange}
        heading={LEVEL_INFO[difficulty].label}
        caption={`Puzzle #${number}`}
        onHome={home}
        onOpenSettings={() => void navigate(ROUTES.settings)}
        onSolved={onSolved}
        onFailed={onFailed}
        solvedActions={
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={newGame}>
              New game
            </button>
            <button type="button" className={styles.secondary} onClick={replay}>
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
