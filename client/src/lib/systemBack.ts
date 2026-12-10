/**
 * Telling "back, as the app did it" from "back, as the system did it".
 *
 * WebKit — every browser on iOS, Safari on the Mac — animates a history pop
 * itself: dragging in from the left edge (an installed PWA included) slides a
 * snapshot of the page away and commits the navigation. The app only ever sees
 * a `popstate`. If it then plays its own exit as well — the pushed layer slides
 * out, the page below springs back from its parallax shift — that second
 * animation runs underneath the system's and is uncovered the moment the
 * snapshot lifts: the page you just swiped away appears to slide in again from
 * the right, and goes out a second time.
 *
 * So the rule is: a pop the app did not start, and that the system animated, is
 * applied at once. "The system animated it" means an edge swipe: any pop in an
 * installed PWA (no browser toolbar, so the swipe is the only way the system
 * pops), or a pop that follows a touch which began at the left edge in a
 * browser tab. A pop the app started (the back button, our own edge drag) goes
 * through `markAppBack()` first and animates as always. So do the ones the
 * system does NOT animate: Safari's toolbar back button, and Chromium on
 * Android and desktop, which have no such gesture.
 */

/** How long after a system pop the layers still count as "being popped by the system". */
const SYSTEM_POP_WINDOW_MS = 700;
/** An app-started back that never produced a popstate must not eat the next system one. */
const APP_BACK_TTL_MS = 1000;

/** A touch this close to the left edge is where the system's swipe-back starts. */
const EDGE_PX = 32;
/** Longest drag-and-release we still attribute a pop to. */
const EDGE_TOUCH_TTL_MS = 3000;

let appBackAt = -Infinity;
let systemPopAt = -Infinity;
let edgeTouchAt = -Infinity;

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** True where the engine plays its own animation for a history pop. */
export function systemAnimatesHistoryPop(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vendor === 'string' && navigator.vendor.startsWith('Apple');
}

function standalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches);
}

/** Call immediately before an app-initiated `navigate(-1)`, so the pop it causes still animates. */
export function markAppBack(): void {
  appBackAt = now();
}

/**
 * True while the most recent history pop was the system's own. Read it during
 * render: a layer or page that changes because of a pop does so in the render
 * that follows the `popstate`, inside the window below.
 */
export function isSystemPop(): boolean {
  return now() - systemPopAt < SYSTEM_POP_WINDOW_MS;
}

function onPopState(): void {
  if (now() - appBackAt < APP_BACK_TTL_MS) {
    appBackAt = -Infinity; // consumed: this pop is ours
    return;
  }
  if (!systemAnimatesHistoryPop()) return;
  // Installed: there is no toolbar, so a pop we did not start is the edge swipe.
  // In a tab it is one only if a touch started at the edge just before.
  if (standalone() || now() - edgeTouchAt < EDGE_TOUCH_TTL_MS) systemPopAt = now();
}

function onTouchStart(e: TouchEvent): void {
  const t = e.touches?.[0];
  if (t && t.clientX <= EDGE_PX) edgeTouchAt = now();
}

// Capture phase, so it runs before the router's own popstate listener has a
// chance to start the render that reads isSystemPop().
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', onPopState, true);
  window.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
}

/** Test hook: forget everything. */
export function resetSystemBack(): void {
  appBackAt = -Infinity;
  systemPopAt = -Infinity;
  edgeTouchAt = -Infinity;
}
