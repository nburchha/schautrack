/**
 * Route chunks are code-split (lazyRoute). Pushing a layer should never flash a
 * skeleton, so the app registers each lazy route's loader against a path
 * pattern and PushLink calls preloadRoute() on pointerdown / focus. A loader
 * runs at most once; failures are ignored (the real navigation retries and
 * surfaces them through lazyRoute's reload logic).
 */
type Loader = () => Promise<unknown>;

const entries: { match: RegExp; load: Loader; started: boolean }[] = [];

export function registerPreload(match: RegExp, load: Loader): void {
  entries.push({ match, load, started: false });
}

export function preloadRoute(path: string): void {
  const pathname = path.split(/[?#]/)[0] ?? path;
  for (const e of entries) {
    if (e.started || !e.match.test(pathname)) continue;
    e.started = true;
    e.load().catch(() => {
      e.started = false;
    });
  }
}

/** Warm the sibling tab chunks once the browser is idle (called after the first authenticated render). */
export function preloadWhenIdle(paths: string[]): void {
  const run = () => paths.forEach(preloadRoute);
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 1500);
}
