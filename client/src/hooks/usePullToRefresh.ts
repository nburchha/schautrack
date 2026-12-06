import { useEffect, useRef, useState } from 'react';
import { haptic } from '@/lib/haptics';
import { isStandalone } from '@/hooks/useInstallPrompt';

/** Distance (px of finger travel after damping) at which letting go refreshes. */
export const PULL_THRESHOLD = 64;
const MAX_PULL = 110;
const DAMPING = 0.5;

interface Options {
  onRefresh: () => Promise<unknown>;
  /** Defaults to "installed app on a touch device": a browser tab already has its own pull-to-refresh. */
  enabled?: boolean;
}

function defaultEnabled(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches && isStandalone();
}

/**
 * Pull-to-refresh for the installed app. The standalone shell turns the
 * browser's own gesture off (overscroll-behavior), so this puts it back with
 * app-appropriate feedback. Only starts when the page is scrolled to the top
 * and no modal holds the scroll lock.
 */
export function usePullToRefresh({ onRefresh, enabled }: Options) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;
  const active = enabled ?? defaultEnabled();

  useEffect(() => {
    if (!active) return;
    let startY: number | null = null;
    let startX = 0;
    let pulled = 0;
    let armed = false;
    let busy = false;

    const reset = () => {
      startY = null;
      pulled = 0;
      armed = false;
      setPull(0);
    };

    const onStart = (e: TouchEvent) => {
      if (busy || window.scrollY > 0 || document.body.style.overflow === 'hidden' || document.body.hasAttribute('data-scroll-locked') || document.querySelector('[data-stack-layer]')) return;
      startY = e.touches[0]?.clientY ?? null;
      startX = e.touches[0]?.clientX ?? 0;
    };

    const onMove = (e: TouchEvent) => {
      if (startY === null) return;
      const touch = e.touches[0];
      if (!touch) return;
      const dy = touch.clientY - startY;
      // Horizontal drags (swipe rows) and upward scrolls are not pulls.
      if (dy <= 0 || Math.abs(touch.clientX - startX) > Math.abs(dy)) {
        if (pulled > 0) reset();
        return;
      }
      pulled = Math.min(dy * DAMPING, MAX_PULL);
      if (pulled >= PULL_THRESHOLD && !armed) {
        armed = true;
        haptic('select');
      } else if (pulled < PULL_THRESHOLD) {
        armed = false;
      }
      setPull(pulled);
    };

    const onEnd = async () => {
      if (startY === null) return;
      const shouldRefresh = pulled >= PULL_THRESHOLD;
      startY = null;
      if (!shouldRefresh) {
        reset();
        return;
      }
      busy = true;
      setRefreshing(true);
      setPull(PULL_THRESHOLD);
      try {
        await onRefreshRef.current();
      } catch {
        /* queries surface their own errors */
      }
      busy = false;
      setRefreshing(false);
      reset();
    };

    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: true });
    document.addEventListener('touchend', onEnd);
    document.addEventListener('touchcancel', reset);
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', reset);
    };
  }, [active]);

  return { pull, refreshing };
}
