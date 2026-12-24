/**
 * Where a failed background task goes.
 *
 * These are things the player never waits for — writing the game to storage, recording a result,
 * reporting an achievement. There is no screen to put an error on and nothing useful to ask the
 * player to do, so the handler only makes the failure visible to a developer. The point is that it
 * is visible at all: a promise left unhandled fails silently, and a save that quietly stopped
 * working looks exactly like a save that worked.
 *
 * `task` names the task in the present tense, so the log reads "Could not save the game".
 */
export function reportFailure(task: string): (error: unknown) => void {
  return (error: unknown) => {
    console.error(`Could not ${task}:`, error);
  };
}
