import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { MotionConfig } from 'motion/react';
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import ErrorBoundary from '@/components/ErrorBoundary';
import App from './App';
import { i18nReady } from '@/i18n';
import { persistOptions } from '@/lib/queryPersistence';
import { initPwa } from '@/lib/pwa';
// Self-hosted Noto Sans (weights 400/500/600/700) and Space Grotesk (500/700) —
// replaces the third-party Google Fonts request for GDPR compliance and
// air-gapped/self-hosted support. Latin and Latin Extended only; see the header
// of fonts.css for why the @font-face rules are declared there rather than
// imported from @fontsource directly.
import '@/styles/fonts.css';
import '@/styles/global.css';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5_000,
      retry: 1,
      refetchOnWindowFocus: true,
      // Keep serving the persisted copy while offline instead of pausing the
      // query forever: the request fails fast and the cached data stays on screen.
      networkMode: 'offlineFirst',
      // Persisted entries must outlive the 5 s staleTime window, or a restored
      // cache would be garbage-collected before the first render uses it.
      gcTime: 24 * 60 * 60 * 1000,
    },
    // Writes fail fast offline (the existing error toasts show) instead of
    // queueing silently and replaying minutes later; offline editing is out of scope.
    mutations: { networkMode: 'always' },
  },
});

// Do not paint the fallback English UI before a returning user's stored
// language has been loaded. Subsequent changes are handled by the backend
// above and react-i18next re-renders once their namespace chunks arrive.
void i18nReady.then(() => {
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- index.html always ships #root; if it is missing, crashing at boot is the honest failure
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={persistOptions(queryClient)}
          // A restored entry can be seconds old and would count as fresh (staleTime),
          // so a change saved just before a reload would show its old value. Mark
          // everything stale: online the screen updates immediately, offline the
          // failed refetch leaves the saved copy on screen (networkMode offlineFirst).
          onSuccess={() => void queryClient.invalidateQueries()}
        >
          <MotionConfig reducedMotion="user">
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </MotionConfig>
        </PersistQueryClientProvider>
      </ErrorBoundary>
    </StrictMode>
  );
});

initPwa();
