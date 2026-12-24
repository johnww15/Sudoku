/** What the player has done so far, handed from the game to the save and record code. */
export interface GameProgress {
  elapsedMs: number;
  mistakes: number;
  hintsUsed: number;
}
