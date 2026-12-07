import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { lazyRoute } from '@/lib/lazyRoute';
import { useEverTrue } from '@/lib/useEverTrue';
import { useAuthStore } from '@/stores/authStore';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { useNavStore } from '@/stores/navStore';
import { preloadWhenIdle } from '@/lib/routePreload';
import OfflineBanner from './OfflineBanner';
import PullToRefresh from './PullToRefresh';
import Sidebar from './Sidebar';
import TabBar from './TabBar';
import { StackRootContext } from './StackRootContext';
import { TABS, tabForPath } from './tabs';
import { useKeyboardInset } from './useKeyboardInset';
import { useTabScrollRestoration } from './useTabScrollRestoration';

/**
 * The authenticated frame: a sidebar at desktop width, a floating tab bar below
 * it, and one shared root the pushed layers portal into. Tab roots scroll the
 * document (so the status-bar tap-to-top gesture works); layers own their scroll.
 */
// Code-split: only an account that still owes the tour, or a Settings replay, ever loads it.
const WelcomeSheet = lazyRoute(() => import('@/components/Onboarding/WelcomeSheet'));

export default function AppShell() {
  const tourWanted = useAuthStore((s) => !!s.user && !s.user.onboardingCompleted);
  const tourOpen = useOnboardingStore((s) => s.open);
  const mountTour = useEverTrue(tourWanted || tourOpen);
  const { pathname } = useLocation();
  const [stackRoot, setStackRoot] = useState<HTMLElement | null>(null);
  useKeyboardInset();
  useTabScrollRestoration();

  // Remember where each tab was left, so tapping it again returns there.
  useEffect(() => {
    const tab = tabForPath(pathname);
    if (tab) useNavStore.getState().setLastPath(tab.key, pathname);
  }, [pathname]);

  // The other tabs' chunks load while the browser is idle, so switching never waits.
  useEffect(() => preloadWhenIdle(TABS.map((t) => t.path)), []);

  return (
    <div className="min-h-dvh pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] lg:pl-[calc(260px+env(safe-area-inset-left))]">
      <OfflineBanner />
      <Sidebar />
      <main id="main" className="min-h-dvh">
        <StackRootContext.Provider value={stackRoot}>
          <Suspense fallback={<div className="mx-auto max-w-[680px] px-4 pt-[calc(60px+env(safe-area-inset-top))]"><PageSkeleton /></div>}>
            <Outlet />
          </Suspense>
        </StackRootContext.Provider>
      </main>
      <div id="stack-root" ref={setStackRoot} />
      <TabBar />
      <PullToRefresh />
      {/* Mounted once for the whole authenticated shell: the tour opens on the
          first login wherever the user lands, and Settings replays it without
          having to navigate anywhere. */}
      {mountTour && (
        <Suspense fallback={null}>
          <WelcomeSheet />
        </Suspense>
      )}
    </div>
  );
}
