import { CalendarDays, ChartNoAxesColumn, Settings, type LucideIcon } from 'lucide-react';

/**
 * The three tabs, defined once for the TabBar and the Sidebar so a destination
 * cannot end up with different glyphs or labels on different viewports.
 */
export type TabKey = 'today' | 'trends' | 'settings';

export interface TabDef {
  key: TabKey;
  /** The tab root; deeper paths below it are pushed layers of the same tab. */
  path: string;
  icon: LucideIcon;
  /** Key in the `common` namespace. */
  labelKey: string;
}

export const TABS: readonly TabDef[] = [
  { key: 'today', path: '/today', icon: CalendarDays, labelKey: 'nav.today' },
  { key: 'trends', path: '/trends', icon: ChartNoAxesColumn, labelKey: 'nav.trends' },
  { key: 'settings', path: '/settings', icon: Settings, labelKey: 'nav.settings' },
];

/** The tab a pathname belongs to (`/settings/account` → settings), or null outside the tabs. */
export function tabForPath(pathname: string): TabDef | null {
  return TABS.find((t) => pathname === t.path || pathname.startsWith(`${t.path}/`)) ?? null;
}

/** True on a tab root itself, where the tab bar's + shows and large titles live. */
export function isTabRoot(pathname: string): boolean {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return TABS.some((t) => t.path === clean);
}
