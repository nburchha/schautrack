import { isValidElement, type ReactElement } from 'react';
import { useLocation, useOutlet } from 'react-router';
import { AnimatePresence } from 'motion/react';
import { isSystemPop } from '@/lib/systemBack';
import StackLayer from './StackLayer';

/**
 * The key of the child route currently shown here. React Router keeps the match
 * of the child on the outlet element it hands out; reading it gives a key that
 * is stable while the layer navigates deeper (its own children change, it does
 * not) and changes when a sibling replaces it. Falls back to the pathname, which
 * is correct for flat nesting; StackOutlet.test pins both behaviours.
 */
function childKey(outlet: ReactElement | null, fallback: string): string {
  const inner = (outlet?.props as { children?: unknown } | undefined)?.children;
  if (isValidElement(inner)) {
    const match = (inner.props as { match?: { pathnameBase?: string } }).match;
    if (match?.pathnameBase) return match.pathnameBase;
  }
  return fallback;
}

/**
 * Renders the child route as a pushed layer over this page. Every page that can
 * be a parent mounts one (Page does it for you); nesting gives the stack:
 *
 *   /settings                 tab root       ── StackOutlet ─┐
 *     /settings/account       layer 1  ◄──────────────────────┘ ── StackOutlet ─┐
 *       /settings/account/password  layer 2  ◄─────────────────────────────────┘
 *
 * `initial={false}` so a deep link or tab restore paints the whole stack at once
 * instead of animating every layer in. The exiting layer keeps the element it
 * had (AnimatePresence holds the old child), so it slides out showing the page
 * it was, not the one that replaced it.
 *
 * `custom` reaches that held child, whose props can no longer change: it is how
 * a layer popped by the system's own swipe-back (which has already animated the
 * pop) leaves at once instead of sliding out a second time. See lib/systemBack.
 */
export default function StackOutlet() {
  const outlet = useOutlet();
  const { pathname } = useLocation();
  return (
    <AnimatePresence initial={false} custom={isSystemPop()}>
      {outlet && <StackLayer key={childKey(outlet, pathname)}>{outlet}</StackLayer>}
    </AnimatePresence>
  );
}
