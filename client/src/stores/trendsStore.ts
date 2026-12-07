import { create } from 'zustand';

export const TRENDS_RANGES = [7, 30, 180] as const;
export type TrendsRange = (typeof TRENDS_RANGES)[number];

const KEY = 'schautrack.trendsRange';

function load(): TrendsRange {
  try {
    const stored = Number(window.localStorage.getItem(KEY));
    return (TRENDS_RANGES as readonly number[]).includes(stored) ? (stored as TrendsRange) : 30;
  } catch {
    return 30;
  }
}

interface TrendsState {
  range: TrendsRange;
  setRange: (range: TrendsRange) => void;
}

/** The span Trends charts (a week, a month, six months). Remembered across visits, not across devices. */
export const useTrendsStore = create<TrendsState>()((set) => ({
  range: load(),
  setRange: (range) => {
    try { window.localStorage.setItem(KEY, String(range)); } catch { /* private mode: still works for this visit */ }
    set({ range });
  },
}));
