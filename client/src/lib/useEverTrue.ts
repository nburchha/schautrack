import { useState } from 'react';

/**
 * True from the first render in which `flag` is true, and for good after.
 *
 * Sheets and dialogs are code-split and mounted only once they are first
 * needed; staying mounted afterwards lets their own exit animation play and
 * keeps their state, instead of tearing them down the moment `flag` drops.
 */
export function useEverTrue(flag: boolean): boolean {
  const [ever, setEver] = useState(flag);
  if (flag && !ever) setEver(true);
  return ever || flag;
}
