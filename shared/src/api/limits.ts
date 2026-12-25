export const PUZZLES_MAX_COUNT = 10;
export const PUZZLES_MAX_EXCLUDE = 200;

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 20;
/** Letters, numbers and underscore only. */
export const USERNAME_PATTERN = /^[A-Za-z0-9_]+$/;
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

/** Most games one import request may carry. */
export const GAMES_MAX_BATCH = 100;
/** More than the catalogue will hold; only a bound on what a request may carry. */
export const ACHIEVEMENTS_MAX_SENT = 200;
