import type { QueryClient } from '@tanstack/react-query';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';

const STORAGE_KEY = 'schautrack.queryCache';
const MAX_AGE = 24 * 60 * 60 * 1000;

// Read-side data the app shows offline. Anything not listed here (admin data,
// food search results) is never written to disk. `settings` is deliberately
// absent: its page autosaves, so a restored copy that is a moment out of date
// could be edited and written back over newer server values.
const PERSISTED_ROOTS = new Set([
  'dashboard',
  'day-entries',
  'overview',
  'entry',
  'weight',
  'note',
  'plan',
  'savedFoods',
  'todos',
  'todos-day',
  'goal-recent',
]);

export const persister = createSyncStoragePersister({
  storage: typeof window === 'undefined' ? undefined : window.localStorage,
  key: STORAGE_KEY,
  // localStorage writes are synchronous; coalesce bursts of cache updates.
  throttleTime: 250,
});

export function persistOptions(
  queryClient: QueryClient,
): Omit<PersistQueryClientOptions, 'queryClient'> & { queryClient: QueryClient } {
  return {
    queryClient,
    persister,
    maxAge: MAX_AGE,
    // A new build may change response shapes; drop what an old build wrote.
    buster: import.meta.env.VITE_BUILD_VERSION ?? 'dev',
    dehydrateOptions: {
      shouldDehydrateQuery: (query) =>
        query.state.status === 'success' && PERSISTED_ROOTS.has(String(query.queryKey[0])),
    },
  };
}

/** Wipe the on-disk copy. Call on logout and on session loss so the next user of this device sees nothing. */
export function clearPersistedQueries(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable: nothing was persisted */
  }
}
