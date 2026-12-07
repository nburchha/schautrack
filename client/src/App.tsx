import { Suspense, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { useAuthStore } from '@/stores/authStore';
import { useDashboardStore } from '@/stores/dashboardStore';
import { useSSE } from '@/hooks/useSSE';
import { setOn401 } from '@/api/client';
import { queryClient } from './main';
import Toaster from '@/components/ui/Toaster';
import { lazyRoute } from '@/lib/lazyRoute';
import { useEverTrue } from '@/lib/useEverTrue';
import { useStepUpStore } from '@/stores/stepUpStore';
import AppRouter from './router';
import i18n, { isSupportedLanguage } from '@/i18n';

// Code-split: the modal is only ever needed once a sensitive action asks to re-authenticate.
const StepUpModal = lazyRoute(() => import('@/components/StepUpModal'));

export default function App() {
  const mountStepUp = useEverTrue(useStepUpStore((s) => s.pending !== null));
  const { fetchUser, isInitialized, user, clearUser } = useAuthStore();
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  // Wire up global 401 handler — clears auth, cache, and redirects to login
  // Only redirect if the user was previously authenticated (session expired)
  useEffect(() => {
    setOn401(() => {
      const wasAuthenticated = useAuthStore.getState().isInitialized && useAuthStore.getState().user !== null;
      clearUser();
      queryClient.clear();
      useDashboardStore.getState().reset();
      if (wasAuthenticated) {
        navigateRef.current('/login', { replace: true });
      }
    });
  }, [clearUser]);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  // Apply the logged-in user's explicit language preference. When it's null
  // ("Automatic"), leave i18next's browser detection in charge.
  useEffect(() => {
    const pref = user?.language;
    if (pref && isSupportedLanguage(pref) && i18n.language !== pref) {
      i18n.changeLanguage(pref);
    }
  }, [user?.language]);

  // Only connect SSE when authenticated
  return (
    <>
      {user && <SSEProvider />}
      <Toaster />
      {mountStepUp && (
        <Suspense fallback={null}>
          <StepUpModal />
        </Suspense>
      )}
      {isInitialized ? <AppRouter /> : <LoadingScreen />}
    </>
  );
}

function SSEProvider() {
  useSSE();
  return null;
}

// Same picture as the static splash in index.html, so the handover from the
// first paint to React is invisible.
function LoadingScreen() {
  return (
    <div role="status" aria-busy="true" className="boot-splash">
      <img src="/icon-192.png" width="96" height="96" alt="" />
    </div>
  );
}
