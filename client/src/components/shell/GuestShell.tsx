import { Suspense } from 'react';
import { Link, Outlet } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/stores/authStore';
import { PageSkeleton } from '@/components/ui/Skeleton';
import GuestFooter from './GuestFooter';

/** The frame of every signed-out page (and the public legal pages): a slim header, the page, the footer. */
export default function GuestShell() {
  const { t } = useTranslation('common');
  const user = useAuthStore((s) => s.user);

  return (
    <div className="flex min-h-dvh flex-col pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]">
      <header className="relative z-10">
        <div className="mx-auto flex max-w-[1100px] items-center justify-between px-4 py-3">
          <Link to={user ? '/today' : '/'} className="flex items-center gap-2.5 text-label no-underline">
            <img src="/logo-128.webp" alt="" width={44} height={44} decoding="async" className="size-11 rounded-[11px] object-cover" />
            <span className="flex flex-col leading-none">
              <span className="text-headline">{t('app.name')}</span>
              <span className="text-footnote text-label-2">{t('header.tagline')}</span>
            </span>
          </Link>
          {!user && (
            <nav className="flex items-center gap-1">
              <Link to="/login" className="press-fade rounded-full px-3 py-2 text-body text-tint">{t('nav.login')}</Link>
              <Link to="/register" className="press-fade rounded-full px-3 py-2 text-body text-tint">{t('nav.register')}</Link>
            </nav>
          )}
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 pb-8 pt-2">
        <Suspense fallback={<PageSkeleton />}>
          <Outlet />
        </Suspense>
      </main>
      <GuestFooter />
    </div>
  );
}
