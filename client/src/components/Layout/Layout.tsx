import { Suspense, type ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useAuthStore } from '@/stores/authStore';
import Header from './Header';
import Footer from './Footer';
import Sidebar from './Sidebar';
import BottomNav from './BottomNav';
import OfflineBanner from './OfflineBanner';
import PullToRefresh from './PullToRefresh';
import { PageSkeleton } from '@/components/ui/Skeleton';
import WelcomeTour from '@/components/Onboarding/WelcomeTour';

// Re-keying on the first path segment replays the entrance fade when the user
// switches section, without remounting a page that only changes a sub-route.
function PageTransition({ children }: { children: ReactNode }) {
  const section = useLocation().pathname.split('/')[1] ?? '';
  return <div key={section} className="page-enter">{children}</div>;
}

export default function Layout() {
  const user = useAuthStore((s) => s.user);

  if (!user) {
    return (
      <div className="flex min-h-dvh flex-col overflow-x-hidden pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
        <Header />
        <main className="mx-auto w-full max-w-[1100px] flex-1 overflow-x-hidden px-4 pt-2 pb-8">
          <Suspense fallback={<PageSkeleton />}>
            <PageTransition><Outlet /></PageTransition>
          </Suspense>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-dvh overflow-x-hidden pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] lg:p-0">
      <Sidebar />
      <div className="flex min-h-dvh flex-col lg:pl-[220px]">
        <OfflineBanner />
        {/* On mobile the tab-bar clearance lives on the footer wrapper below,
            so main only needs ordinary bottom padding — reserving it in both
            places is what left a canyon between the last card and the footer. */}
        <main className="mx-auto w-full max-w-4xl flex-1 overflow-x-hidden px-4 pt-3 pb-4 lg:pb-8">
          <Suspense fallback={<PageSkeleton />}>
            <PageTransition><Outlet /></PageTransition>
          </Suspense>
        </main>
        <div className="pb-[calc(4rem+env(safe-area-inset-bottom))] opacity-60 lg:pb-0 lg:opacity-100">
          <Footer />
        </div>
      </div>
      <BottomNav />
      <PullToRefresh />
      {/* Mounted once for the whole authenticated shell: the tour opens on the
          first login wherever the user lands, and Settings replays it without
          having to navigate anywhere. */}
      <WelcomeTour />
    </div>
  );
}
