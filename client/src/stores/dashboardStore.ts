import { create } from 'zustand';

interface DashboardState {
  /** The day Today is showing, as "YYYY-MM-DD" in the account's calendar. */
  selectedDate: string;
  selectDay: (date: string) => void;
  reset: () => void;
}

// Recomputed on each call so `selectedDate` reflects today at reset time, not
// module-load time. Local calendar date, not UTC — toISOString would be
// yesterday/tomorrow around midnight for non-UTC users. The server's date for
// the account's own zone replaces it after the first dashboard fetch.
const today = () => new Date().toLocaleDateString('en-CA');

/**
 * Which day Today shows. Nothing else lives here any more: there is no "current
 * person" (linked people have their own page under Settings) and no range (the
 * week strip and Trends ask the server for exactly the span they draw).
 */
export const useDashboardStore = create<DashboardState>()((set) => ({
  selectedDate: today(),
  selectDay: (date) => set({ selectedDate: date }),
  // Called on logout / session expiry so no account's day leaks into the next login in the same tab.
  reset: () => set({ selectedDate: today() }),
}));
