import { useEffect, useRef } from 'react';

/**
 * A ref that always holds the value from the latest render. Lets an effect or a timer call the newest
 * callback or read the newest value without re-subscribing every time it changes.
 *
 * It updates in an effect, so it is current for any effect declared after it in the same component
 * and for anything that runs later (events, timers), but not during render.
 */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
