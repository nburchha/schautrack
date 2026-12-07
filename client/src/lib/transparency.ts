/**
 * "Reduce transparency". Safari has no prefers-reduced-transparency, so the
 * choice is ours: a stored preference that sets `data-transparency="reduced"`
 * on <html>, which global.css turns into the opaque fallbacks for the glass
 * chrome. The OS-level media query is handled in CSS on its own.
 *
 * Three states are stored: '1' reduced, '0' glass on (the user said so), and
 * nothing (undecided, so the frame probe below may decide once).
 */
const KEY = 'schautrack.reduceTransparency';
const PROBED_KEY = 'schautrack.transparencyProbed';

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Private mode: the choice lasts for this page view only.
  }
}

export function getReduceTransparency(): boolean {
  return read(KEY) === '1';
}

/** True once the user (or the probe) has made the call; the probe never overrides an explicit choice. */
export function hasTransparencyChoice(): boolean {
  return read(KEY) !== null;
}

export function applyReduceTransparency(reduced: boolean): void {
  if (reduced) document.documentElement.dataset.transparency = 'reduced';
  else delete document.documentElement.dataset.transparency;
}

export function setReduceTransparency(reduced: boolean): void {
  write(KEY, reduced ? '1' : '0');
  applyReduceTransparency(reduced);
}

/** Call once at startup, before first paint. */
export function initTransparency(): void {
  applyReduceTransparency(getReduceTransparency());
}

// ── Frame probe ──────────────────────────────────────────────────────────────
// Blur is the one thing here a weak GPU cannot fake. Rather than sniff devices,
// watch real frames: if the 95th percentile of frame gaps while the user scrolls
// is over 24ms across at least 90 frames, the glass is costing them, so it goes
// opaque. Display › Reduce transparency turns it back on.

export const PROBE_MIN_FRAMES = 90;
export const PROBE_SLOW_P95_MS = 24;
// A gap longer than this is the page idling or a tab switch, not a slow frame.
const PROBE_MAX_GAP_MS = 250;

export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[idx];
}

/** Collects frame gaps and gives one verdict once there are enough of them. */
export function createFrameProbe(onVerdict: (slow: boolean, p95: number) => void) {
  const gaps: number[] = [];
  let done = false;
  return {
    frame(gapMs: number) {
      if (done || gapMs <= 0 || gapMs > PROBE_MAX_GAP_MS) return;
      gaps.push(gapMs);
      if (gaps.length < PROBE_MIN_FRAMES) return;
      done = true;
      const p95 = percentile(gaps, 0.95);
      onVerdict(p95 > PROBE_SLOW_P95_MS, p95);
    },
    get done() {
      return done;
    },
  };
}

export interface ProbeEnv {
  raf: (cb: (t: number) => void) => unknown;
  now: () => number;
  target: Pick<Document, 'addEventListener' | 'removeEventListener'>;
}

/**
 * Start watching scroll frames. Does nothing when the user already chose or a
 * previous visit already measured. Returns a stop function.
 */
export function startFrameProbe(env?: Partial<ProbeEnv>): () => void {
  if (typeof window === 'undefined' || hasTransparencyChoice() || read(PROBED_KEY) === '1') return () => undefined;
  const raf = env?.raf ?? ((cb) => window.requestAnimationFrame(cb));
  const now = env?.now ?? (() => performance.now());
  const target = env?.target ?? document;

  let scrollingUntil = 0;
  let running = false;
  let last: number | null = null;

  const probe = createFrameProbe((slow) => {
    write(PROBED_KEY, '1');
    if (slow) setReduceTransparency(true);
    stop();
  });

  const tick = (t: number) => {
    if (last != null) probe.frame(t - last);
    last = t;
    if (!probe.done && now() < scrollingUntil) raf(tick);
    else {
      running = false;
      last = null;
    }
  };

  const onScroll = () => {
    scrollingUntil = now() + 120;
    if (running || probe.done) return;
    running = true;
    last = null;
    raf(tick);
  };

  const stop = () => target.removeEventListener('scroll', onScroll, true);
  target.addEventListener('scroll', onScroll, { capture: true, passive: true });
  return stop;
}
