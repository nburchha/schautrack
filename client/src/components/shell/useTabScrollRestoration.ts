import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { useNavStore } from '@/stores/navStore';
import { tabForPath } from './tabs';

/** Put the document back at `y` once the tab's content is tall enough to scroll there (data renders after the route mounts). */
function restoreWhenReady(y: number): () => void {
  let frame = 0;
  let tries = 0;
  const step = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (max >= y || tries++ > 40) {
      window.scrollTo(0, Math.min(y, Math.max(0, max)));
      return;
    }
    frame = requestAnimationFrame(step);
  };
  step();
  return () => cancelAnimationFrame(frame);
}

/**
 * Tab roots scroll the document. Switching tabs swaps the content under one
 * scroll position, so each tab's position is remembered as it is left and put
 * back when it is shown again — a tab keeps the place you were reading.
 */
export function useTabScrollRestoration(): void {
  const { pathname } = useLocation();
  const tab = tabForPath(pathname)?.key ?? null;
  const lastY = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      lastY.current = window.scrollY;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!tab) return;
    const key = `tab:${tab}`;
    const y = useNavStore.getState().scrollByKey[key] ?? 0;
    lastY.current = y;
    const cancel = y > 0 ? restoreWhenReady(y) : (window.scrollTo(0, 0), () => undefined);
    return () => {
      cancel();
      useNavStore.getState().saveScroll(key, lastY.current);
    };
  }, [tab]);
}
