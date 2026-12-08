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
 * So the rule is: a pop the app did not start on a platform that animates it
 * already is applied at once. A pop the app started (the back button, our own
 * edge drag, a keyboard back) goes through `markAppBack()` first and animates
 * as always. Chromium on Android and desktop have no system animation, so they
 * keep ours.
 */

/** How long after a system pop the layers still count as "being popped by the system". */
const SYSTEM_POP_WINDOW_MS = 700;
/** An app-started back that never produced a popstate must not eat the next system one. */
const APP_BACK_TTL_MS = 1000;

let appBackAt = -Infinity;
let systemPopAt = -Infinity;

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** True where the engine plays its own animation for a history pop. */
export function systemAnimatesHistoryPop(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vendor === 'string' && navigator.vendor.startsWith('Apple');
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
  if (systemAnimatesHistoryPop()) systemPopAt = now();
}

// Capture phase, so it runs before the router's own popstate listener has a
// chance to start the render that reads isSystemPop().
if (typeof window !== 'undefined') window.addEventListener('popstate', onPopState, true);

/** Test hook: forget everything. */
export function resetSystemBack(): void {
  appBackAt = -Infinity;
  systemPopAt = -Infinity;
}
