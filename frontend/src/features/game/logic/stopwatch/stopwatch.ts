import { useEffect, useRef, useState } from 'react';

/** The clock is looked at every 250 ms, so a longer silence than this means the app was not running. */
const LONGEST_GAP_MS = 2000;

/** Adds up the time spent running. Takes the clock as an argument so tests can drive it. */
interface Stopwatch {
  start(now: number): void;
  stop(now: number): void;
  elapsed(now: number): number;
}

export function createStopwatch(initialMs = 0): Stopwatch {
  let banked = Math.max(0, initialMs);
  let startedAt: number | null = null;
  return {
    start(now) {
      startedAt ??= now;
    },
    stop(now) {
      if (startedAt !== null) banked += Math.max(0, now - startedAt);
      startedAt = null;
    },
    elapsed(now) {
      return banked + (startedAt === null ? 0 : Math.max(0, now - startedAt));
    },
  };
}

/**
 * Whole milliseconds of play so far (always a multiple of 1000). Counts only while `running` is
 * true and the page is visible, so a hidden tab or a backgrounded app adds nothing. A phone may
 * freeze the app on locking without saying the page is hidden, so a gap in the ticks adds nothing
 * either.
 */
export function useStopwatch(initialMs: number, running: boolean): number {
  const watch = useRef<Stopwatch | null>(null);
  watch.current ??= createStopwatch(initialMs);
  const [seconds, setSeconds] = useState(() => Math.floor(initialMs / 1000));

  useEffect(() => {
    const sw = watch.current;
    if (!sw) return;
    let seen = Date.now();
    // Stops the watch as of the last look if the app has been frozen since then.
    const look = () => {
      const now = Date.now();
      if (now - seen > LONGEST_GAP_MS) sw.stop(seen);
      seen = now;
      return now;
    };
    const sync = () => {
      const now = look();
      if (running && document.visibilityState === 'visible') sw.start(now);
      else sw.stop(now);
      setSeconds(Math.floor(sw.elapsed(now) / 1000));
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    const id = running ? setInterval(sync, 250) : null;
    return () => {
      document.removeEventListener('visibilitychange', sync);
      if (id !== null) clearInterval(id);
      sw.stop(look());
    };
  }, [running]);

  return seconds * 1000;
}
