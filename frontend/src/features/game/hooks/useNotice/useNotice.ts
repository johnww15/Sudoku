import { useEffect, useState } from 'react';

/** How long a notice stays before it clears itself. */
export const NOTICE_MS = 3000;

/** A short message that clears itself, for when a hint is refused. Set it to null to clear it now. */
export function useNotice() {
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (notice === null) return;
    const id = setTimeout(() => {
      setNotice(null);
    }, NOTICE_MS);
    return () => {
      clearTimeout(id);
    };
  }, [notice]);
  return [notice, setNotice] as const;
}
