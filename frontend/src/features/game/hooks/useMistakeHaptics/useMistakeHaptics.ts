import { useEffect, useRef } from 'react';
import { vibrate } from '../../logic/haptics/haptics';

/** A short buzz on each new mistake, where the device allows it. */
export function useMistakeHaptics(mistakes: number, enabled: boolean) {
  const previous = useRef(mistakes);
  useEffect(() => {
    if (mistakes > previous.current) vibrate(60, enabled);
    previous.current = mistakes;
  }, [mistakes, enabled]);
}
