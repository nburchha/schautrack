import { Link, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/stores/authStore';
import { useDashboardStore } from '@/stores/dashboardStore';
import { useNavStore } from '@/stores/navStore';
import { haptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { preloadRoute } from '@/lib/routePreload';
import Badge from '@/components/ui/Badge';
import AddButton from './AddButton';
import { TABS, isTabRoot, tabForPath } from './tabs';
import { useKeyboardOpen } from './useKeyboardInset';

/**
 * The floating tab bar: a glass capsule of three tabs above the home indicator
 * and, on a tab root, a separate round + beside it.
 *
 * Tapping a tab goes where that tab was last left (its pushed layer included);
 * tapping the active tab pops to its root, or scrolls to the top when already
 * there. It steps out of the way while a text field has the keyboard open.
 */
export default function TabBar() {
  const { t } = useTranslation('common');
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const lastPathByTab = useNavStore((s) => s.lastPathByTab);
  const pending = useAuthStore((s) => s.pendingLinkRequests);
  const keyboardOpen = useKeyboardOpen();
  const activeKey = tabForPath(pathname)?.key;
  // Adding is for your own diary: while a linked account's day is on screen
  // (the Today page still has the person switcher), there is nothing to add to.
  const canEdit = useDashboardStore((s) => s.canEdit);
  const showAdd = isTabRoot(pathname) && canEdit;

  return (
    <div
      className={cn(
        'pointer-events-none fixed inset-x-0 bottom-0 z-40 flex items-end justify-center gap-3 px-4 pb-[calc(10px+env(safe-area-inset-bottom))] transition-transform duration-200 ease-out lg:hidden',
        keyboardOpen && 'translate-y-[160%]',
      )}
    >
      <nav
        aria-label={t('nav.primary')}
        data-testid="tab-bar"
        className="material-chrome pointer-events-auto flex h-16 w-full max-w-[400px] items-stretch gap-1 rounded-full p-1.5"
      >
        {TABS.map((tab) => {
          const active = tab.key === activeKey;
          const Icon = tab.icon;
          const badge = tab.key === 'settings' ? pending : 0;
          return (
            <Link
              key={tab.key}
              to={lastPathByTab[tab.key] ?? tab.path}
              data-testid={`tab-${tab.key}`}
              aria-current={active ? 'page' : undefined}
              onPointerDown={() => preloadRoute(tab.path)}
              onClick={(e) => {
                haptic('tap');
                if (!active) return;
                // Re-tapping the active tab: back to its root, or to the top of it.
                e.preventDefault();
                if (pathname !== tab.path) navigate(tab.path);
                else window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={cn(
                'relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full no-underline transition-colors',
                active ? 'bg-fill-3 text-tint' : 'text-label-2',
              )}
            >
              <Icon aria-hidden="true" className="size-6" strokeWidth={active ? 2.25 : 1.75} fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.16 : 0} />
              <span className="text-caption1 font-medium">{t(tab.labelKey)}</span>
              {badge > 0 && (
                <>
                  <Badge dot aria-hidden className="absolute right-[calc(50%-18px)] top-2 ring-2 ring-[var(--opaque)]" />
                  <span className="sr-only">{t('nav.pendingLinkRequests', { n: badge })}</span>
                </>
              )}
            </Link>
          );
        })}
      </nav>
      {showAdd && <AddButton className="pointer-events-auto" />}
    </div>
  );
}
