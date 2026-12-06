/**
 * "Reduce transparency". Safari has no prefers-reduced-transparency, so the
 * choice is ours: a stored preference that sets `data-transparency="reduced"`
 * on <html>, which global.css turns into the opaque fallbacks for the glass
 * chrome. The OS-level media query is handled in CSS on its own.
 */
const KEY = 'schautrack.reduceTransparency';

export function getReduceTransparency(): boolean {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function applyReduceTransparency(reduced: boolean): void {
  if (reduced) document.documentElement.dataset.transparency = 'reduced';
  else delete document.documentElement.dataset.transparency;
}

export function setReduceTransparency(reduced: boolean): void {
  try {
    if (reduced) window.localStorage.setItem(KEY, '1');
    else window.localStorage.removeItem(KEY);
  } catch {
    // Private mode: the choice lasts for this page view only.
  }
  applyReduceTransparency(reduced);
}

/** Call once at startup, before first paint. */
export function initTransparency(): void {
  applyReduceTransparency(getReduceTransparency());
}
