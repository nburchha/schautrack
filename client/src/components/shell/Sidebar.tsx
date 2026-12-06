import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useDashboardStore } from '@/stores/dashboardStore';
import { useNavStore } from '@/stores/navStore';
import { useOnline } from '@/hooks/useOnline';
import { cn } from '@/lib/utils';
import { preloadRoute } from '@/lib/routePreload';
import Badge from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { TABS, tabForPath } from './tabs';

/**
 * Desktop and iPad navigation: a translucent sidebar with the same three
 * sections as the tab bar, plus an Add food button (the round + only exists
 * under the tab bar). Hidden below `lg`.
 */
export default function Sidebar() {
  const canEdit = useDashboardStore((s) => s.canEdit);
  const { t } = useTranslation('common');
  const { pathname } = useLocation();
  const pending = useAuthStore((s) => s.pendingLinkRequests);
  const lastPathByTab = useNavStore((s) => s.lastPathByTab);
  const online = useOnline();
  const activeKey = tabForPath(pathname)?.key;

  return (
    <aside
      data-testid="sidebar"
      className="material-chrome fixed inset-y-0 left-0 z-40 hidden w-[260px] flex-col gap-6 rounded-none border-y-0 border-l-0 p-4 pt-6 lg:flex"
    >
      <Link to="/today" className="flex items-center gap-3 px-2 text-label no-underline">
        <img src="/logo-128.webp" alt="" width={36} height={36} decoding="async" className="size-9 rounded-[9px] object-cover" />
        <span className="text-title3">{t('app.name')}</span>
      </Link>

      <nav aria-label={t('nav.primary')} className="flex flex-col gap-1">
        {TABS.map((tab) => {
          const active = tab.key === activeKey;
          const Icon = tab.icon;
          const badge = tab.key === 'settings' ? pending : 0;
          return (
            <Link
              key={tab.key}
              to={lastPathByTab[tab.key] ?? tab.path}
              data-testid={`sidebar-${tab.key}`}
              aria-current={active ? 'page' : undefined}
              onPointerEnter={() => preloadRoute(tab.path)}
              className={cn(
                'relative flex min-h-11 items-center gap-3 rounded-[12px] px-3 text-body no-underline transition-colors',
                active ? 'bg-tint-soft font-semibold text-tint' : 'text-label hover:bg-fill-4',
              )}
            >
              <Icon aria-hidden="true" className="size-5" strokeWidth={active ? 2.25 : 1.75} />
              {t(tab.labelKey)}
              {badge > 0 && (
                <>
                  <Badge className="ml-auto" aria-hidden>{badge}</Badge>
                  <span className="sr-only">{t('nav.pendingLinkRequests', { n: badge })}</span>
                </>
              )}
            </Link>
          );
        })}
      </nav>

      {canEdit && (
        <Button asChild disabled={!online} className="mt-auto" size="lg">
          <Link to={{ pathname: '/today', search: '?add=1' }} data-testid="sidebar-add" aria-disabled={!online || undefined}>
            <Plus aria-hidden="true" className="size-5" strokeWidth={2.5} />
            {t('nav.addFood')}
          </Link>
        </Button>
      )}
    </aside>
  );
}
