import { create } from 'zustand';
import type { User } from '@/types';
import { getMe } from '@/api/auth';
import { ApiError } from '@/api/client';
import { clearPersistedQueries } from '@/lib/queryPersistence';

interface AuthState {
  user: User | null;
  isAdmin: boolean;
  pendingLinkRequests: number;
  /** Whether the server offers barcode lookup (enable_barcode). */
  barcodeEnabled: boolean;
  isLoading: boolean;
  isInitialized: boolean;
  fetchUser: () => Promise<void>;
  setUser: (user: User | null, isAdmin?: boolean) => void;
  clearUser: () => void;
}

// Last session snapshot, so a cold start with no network opens the app for the
// returning user instead of the login page. It holds the profile /api/me
// returned and is removed whenever the session ends (logout, 401).
const SNAPSHOT_KEY = 'schautrack.session';

interface SessionSnapshot {
  user: User;
  isAdmin: boolean;
  pendingLinkRequests: number;
  barcodeEnabled: boolean;
}

function readSnapshot(): SessionSnapshot | null {
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_KEY);
    return raw ? (JSON.parse(raw) as SessionSnapshot) : null;
  } catch {
    return null;
  }
}

function writeSnapshot(snapshot: SessionSnapshot | null) {
  try {
    if (snapshot) window.localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
    else window.localStorage.removeItem(SNAPSHOT_KEY);
  } catch {
    /* storage unavailable or full: offline start just won't be available */
  }
}

/** True when the failure says "can't reach the server", not "the server said no". */
function isUnreachable(err: unknown): boolean {
  if (err instanceof ApiError) return err.status >= 500;
  return true; // fetch() rejects with a TypeError when offline
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAdmin: false,
  pendingLinkRequests: 0,
  barcodeEnabled: false,
  isLoading: true,
  isInitialized: false,

  fetchUser: async () => {
    // Only surface the loading state on the initial fetch. Background
    // refreshes (e.g. Settings' onSave → refresh) must not flip pages into
    // their loading gate — that unmounts the whole tree and wipes local UI
    // state (2FA backup codes reveal, in-flight form values).
    if (!get().user) set({ isLoading: true });
    try {
      const data = await getMe();
      const previous = readSnapshot();
      // A different account on this device must not see the previous one's cached data.
      if (previous && data.user && previous.user.id !== data.user.id) clearPersistedQueries();
      writeSnapshot(
        data.user
          ? { user: data.user, isAdmin: data.isAdmin, pendingLinkRequests: data.pendingLinkRequests || 0, barcodeEnabled: !!data.barcodeEnabled }
          : null,
      );
      set({ user: data.user, isAdmin: data.isAdmin, pendingLinkRequests: data.pendingLinkRequests || 0, barcodeEnabled: !!data.barcodeEnabled, isLoading: false, isInitialized: true });
    } catch (err) {
      const snapshot = isUnreachable(err) ? readSnapshot() : null;
      if (snapshot) {
        set({ ...snapshot, isLoading: false, isInitialized: true });
        return;
      }
      if (!isUnreachable(err)) {
        writeSnapshot(null);
        clearPersistedQueries();
      }
      set({ user: null, isAdmin: false, pendingLinkRequests: 0, barcodeEnabled: false, isLoading: false, isInitialized: true });
    }
  },

  setUser: (user, isAdmin = false) => {
    if (user) {
      const { pendingLinkRequests, barcodeEnabled } = get();
      writeSnapshot({ user, isAdmin, pendingLinkRequests, barcodeEnabled });
    }
    set({ user, isAdmin, isLoading: false, isInitialized: true });
  },
  clearUser: () => {
    writeSnapshot(null);
    clearPersistedQueries();
    set({ user: null, isAdmin: false, pendingLinkRequests: 0, barcodeEnabled: false, isLoading: false });
  },
}));
