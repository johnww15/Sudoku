/** React Query cache keys, kept together so a screen that changes data can invalidate the right one. */
export const RECORDS_QUERY_KEY = ['records'] as const;
export const SAVED_QUERY_KEY = ['saved-game'] as const;
export const ACHIEVEMENTS_QUERY_KEY = ['achievements'] as const;
export const ACCOUNT_QUERY_KEY = ['account'] as const;
export const HISTORY_QUERY_KEY = ['history'] as const;
/** True when the device would not store puzzles for offline play. */
export const POOL_FULL_QUERY_KEY = ['pool-full'] as const;
