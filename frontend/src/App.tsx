import { SAMPLE_PUZZLE } from '@sudoku/shared';
import { Game } from './game/Game';

export function App() {
  return <Game puzzle={SAMPLE_PUZZLE.puzzle} />;
}
