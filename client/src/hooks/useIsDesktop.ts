import { useSyncExternalStore } from 'react';

/** Tailwind's `lg` breakpoint: where the sidebar layout and centered form sheets take over. */
export const DESKTOP_QUERY = '(min-width: 1024px)';

function subscribe(cb: () => void) {
  if (typeof window.matchMedia !== 'function') return () => undefined;
  const mql = window.matchMedia(DESKTOP_QUERY);
  mql.addEventListener('change', cb);
  return () => mql.removeEventListener('change', cb);
}

// matchMedia is missing in some non-browser environments (jsdom); treat those as mobile.
function getSnapshot() {
  return typeof window.matchMedia === 'function' && window.matchMedia(DESKTOP_QUERY).matches;
}

export function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
