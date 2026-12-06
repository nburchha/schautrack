import { createContext, useContext, type RefObject } from 'react';

/**
 * The element that scrolls the current page: a pushed layer's own scroll box,
 * or null on a tab root, which scrolls the document (that keeps the status-bar
 * tap-to-top gesture working). The nav bar's scroll sentinel observes against it.
 */
export const ScrollContainerContext = createContext<RefObject<HTMLElement | null> | null>(null);

export function useScrollContainer(): RefObject<HTMLElement | null> | null {
  return useContext(ScrollContainerContext);
}
