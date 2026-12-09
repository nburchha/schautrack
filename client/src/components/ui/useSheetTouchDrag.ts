import { useEffect, useRef } from 'react';
import type { MotionValue } from 'motion/react';
import type { Detent } from './Sheet';

/** Only the last 100 ms of a drag count towards its release velocity. */
const VELOCITY_WINDOW_MS = 100;
/** Movement (px) before a touch is classified as a vertical or horizontal drag. */
const SLOP = 6;
/** How much a pull past the top (the large detent) moves the sheet. */
const RUBBER_BAND = 0.15;

export interface SheetTouchState {
  detent: Detent;
  canMedium: boolean;
  canLarge: boolean;
  /** Called on release: how far the sheet moved from where it was taken over (px, + is down) and the release velocity (px/s). */
  settle: (down: number, velocityY: number) => void;
}

/**
 * Swipe anywhere: a vertical touch drag on the sheet's content moves the sheet
 * the way iOS does. At the large detent it takes over once the content is
 * scrolled to the top (otherwise the content scrolls); at medium there is
 * nothing to scroll, so a pull down dismisses and a pull up expands (when the
 * sheet has a large detent to expand to). Native listeners, because the takeover
 * has to preventDefault a touchmove and React's are passive.
 */
export function useSheetTouchDrag({ scrollEl, enabled, y, state }: {
  scrollEl: HTMLElement | null;
  enabled: boolean;
  /** The sheet's vertical motion value; the gesture drives it directly. */
  y: MotionValue<number>;
  state: SheetTouchState;
}) {
  // The listeners are bound once per element; they read the freshest state here.
  const latest = useRef(state);
  latest.current = state;

  useEffect(() => {
    const el = scrollEl;
    if (!el || !enabled) return;
    let startX = 0;
    let startY = 0;
    let mode: 'idle' | 'pending' | 'native' | 'sheet' = 'idle';
    let takeoverSheetY = 0; // the sheet's y when the gesture took over
    let takeoverClientY = 0; // the finger's clientY at that moment: the sheet moves from here, no jump
    let samples: { t: number; y: number }[] = [];

    // A nested scroller that is not at its top owns a downward drag.
    const nestedScrolled = (target: EventTarget | null) => {
      for (let n = target instanceof Element ? target : null; n && n !== el; n = n.parentElement) {
        const oy = getComputedStyle(n).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight && n.scrollTop > 0) return true;
      }
      return false;
    };

    const abortSheetDrag = () => {
      mode = 'native';
      el.style.overflowY = '';
      samples = [];
      latest.current.settle(y.get() - takeoverSheetY, 0);
    };

    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        if (mode === 'sheet') abortSheetDrag();
        else mode = 'native';
        return;
      }
      const t = e.touches[0]!;
      startX = t.clientX;
      startY = t.clientY;
      mode = 'pending';
      samples = [];
    };
    const onMove = (e: TouchEvent) => {
      if (mode === 'native' || mode === 'idle') return;
      if (e.touches.length !== 1) {
        if (mode === 'sheet') abortSheetDrag();
        else mode = 'native';
        return;
      }
      const t = e.touches[0]!;
      const dy = t.clientY - startY;
      if (mode === 'pending') {
        const dx = t.clientX - startX;
        if (Math.abs(dy) < SLOP && Math.abs(dx) < SLOP) return;
        if (Math.abs(dx) > Math.abs(dy)) { mode = 'native'; return; }
        const { detent, canMedium, canLarge } = latest.current;
        const down = dy > 0;
        const take = down
          ? (detent === 'medium' || (el.scrollTop <= 0 && !nestedScrolled(e.target)))
          : (canMedium && canLarge && detent === 'medium');
        if (!take) { mode = 'native'; return; }
        mode = 'sheet';
        takeoverSheetY = y.get();
        takeoverClientY = t.clientY;
        el.style.overflowY = 'hidden'; // stop the content scrolling under the finger
      }
      if (e.cancelable) e.preventDefault();
      let pos = takeoverSheetY + (t.clientY - takeoverClientY);
      if (pos < 0) pos *= RUBBER_BAND;
      y.set(pos);
      const now = performance.now();
      samples.push({ t: now, y: t.clientY });
      samples = samples.filter((s) => now - s.t < VELOCITY_WINDOW_MS);
    };
    const onEnd = (e: TouchEvent) => {
      if (mode !== 'sheet') {
        if (e.touches.length === 0) mode = 'idle';
        return;
      }
      mode = 'idle';
      el.style.overflowY = '';
      // Prune against the release time too: a pause before letting go means the
      // finger was at rest, whatever speed it had earlier.
      const now = performance.now();
      const recent = samples.filter((s) => now - s.t < VELOCITY_WINDOW_MS);
      const first = recent[0];
      const last = recent[recent.length - 1];
      const velocity = first && last && last.t > first.t ? ((last.y - first.y) / (last.t - first.t)) * 1000 : 0;
      latest.current.settle(y.get() - takeoverSheetY, velocity);
    };

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
      el.style.overflowY = '';
    };
  }, [scrollEl, enabled, y]);
}
