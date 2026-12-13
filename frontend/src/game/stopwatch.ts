import { useEffect, useRef, useState } from 'react';

/** Adds up the time spent running. Takes the clock as an argument so tests can drive it. */
export interface Stopwatch {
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
 * true and the page is visible, so a hidden tab or a backgrounded app adds nothing.
 */
export function useStopwatch(initialMs: number, running: boolean): number {
  const watch = useRef<Stopwatch | null>(null);
  watch.current ??= createStopwatch(initialMs);
  const [seconds, setSeconds] = useState(() => Math.floor(initialMs / 1000));

  useEffect(() => {
    const sw = watch.current;
    if (!sw) return;
    const sync = () => {
      const now = Date.now();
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
      sw.stop(Date.now());
    };
  }, [running]);

  return seconds * 1000;
}
