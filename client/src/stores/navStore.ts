import { create } from 'zustand';
import type { TabKey } from '@/components/shell/tabs';

/**
 * Per-session navigation memory (deliberately not persisted):
 *  - lastPathByTab: where each tab was left, so tapping it again returns to the
 *    layer you were on instead of the root, as UITabBarController does.
 *  - scrollByKey: the document scroll position of a tab root when it was left.
 */
interface NavState {
  lastPathByTab: Partial<Record<TabKey, string>>;
  scrollByKey: Record<string, number>;
  setLastPath: (tab: TabKey, path: string) => void;
  saveScroll: (key: string, y: number) => void;
  reset: () => void;
}

export const useNavStore = create<NavState>((set) => ({
  lastPathByTab: {},
  scrollByKey: {},
  setLastPath: (tab, path) => set((s) => (s.lastPathByTab[tab] === path ? s : { lastPathByTab: { ...s.lastPathByTab, [tab]: path } })),
  saveScroll: (key, y) => set((s) => ({ scrollByKey: { ...s.scrollByKey, [key]: y } })),
  reset: () => set({ lastPathByTab: {}, scrollByKey: {} }),
}));
