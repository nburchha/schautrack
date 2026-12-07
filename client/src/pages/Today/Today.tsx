import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Page } from '@/components/shell/Page';
import { GlassButton } from '@/components/ui/GlassButton';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { QueryError } from '@/components/ui/QueryError';
import { useRequireAuth } from '@/hooks/useAuth';
import { useDashboardConfig } from '@/hooks/useDashboardConfig';
import { useDashboardStore } from '@/stores/dashboardStore';
import { addDays } from '@/lib/week';
import { onDemand } from '@/lib/onDemand';
import DayView from './DayView';

const AddSheet = onDemand(() => import('./add/AddSheet'), /^\/today$/);
const MonthCalendarSheet = onDemand(() => import('./MonthCalendarSheet'), /^\/today$/);

/** "Today", "Yesterday", or the weekday and date. */
function useDayTitle(date: string, todayStr: string) {
  const { t, i18n } = useTranslation('common');
  return useMemo(() => {
    if (date === todayStr) return t('nav.today');
    if (date === addDays(todayStr, -1)) return t('day.yesterday');
    return new Intl.DateTimeFormat(i18n.language, { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
  }, [date, todayStr, t, i18n.language]);
}

/** The Today tab root: your own day, one week strip and one list away from any other. */
export default function Today() {
  const { t } = useTranslation('dashboard');
  const { user, isLoading: authLoading } = useRequireAuth();
  const config = useDashboardConfig(!!user);
  const { selectedDate, selectDay } = useDashboardStore();
  const [addOpen, setAddOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [params, setParams] = useSearchParams();

  // The server's idea of today (the account's time zone) wins over the browser's, once.
  // A ?date= already chosen by the link is not overwritten (the second effect consumes the param, possibly before the config arrives).
  const synced = useRef(false);
  const dateFromUrl = useRef(false);
  useEffect(() => {
    if (synced.current || !config.data) return;
    synced.current = true;
    if (!params.get('date') && !dateFromUrl.current) selectDay(config.data.todayStr);
  }, [config.data, params, selectDay]);

  // /today?add=1 (the + button, the installed app's shortcut) opens the sheet;
  // /today?date=… shows that day. Both flags are consumed so a reload or Back does not repeat them.
  useEffect(() => {
    const add = params.get('add') === '1';
    const date = params.get('date');
    if (!add && !date) return;
    if (add) setAddOpen(true);
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      dateFromUrl.current = true;
      selectDay(date);
    }
    const next = new URLSearchParams(params);
    next.delete('add');
    next.delete('date');
    setParams(next, { replace: true });
  }, [params, setParams, selectDay]);

  const todayStr = config.data?.todayStr ?? selectedDate;
  const title = useDayTitle(selectedDate, todayStr);

  const body = (() => {
    if (config.isError && !config.data) return <QueryError error={config.error} onRetry={() => void config.refetch()} retrying={config.isFetching} />;
    if (authLoading || !user || !config.data) return <PageSkeleton />;
    return (
      <DayView
        userId={user.id}
        date={selectedDate}
        onSelectDate={selectDay}
        canEdit
        entryHref={(e) => `/today/entries/${e.id}`}
        onAdd={() => setAddOpen(true)}
      />
    );
  })();

  return (
    <Page
      largeTitle={title}
      titleTestId="today-title"
      trailing={(
        <GlassButton aria-label={t('calendar.open')} data-testid="today-calendar" onClick={() => setCalendarOpen(true)}>
          <CalendarDays aria-hidden="true" className="size-5" />
        </GlassButton>
      )}
    >
      {body}
      {user && (
        <>
          <AddSheet open={addOpen} onClose={() => setAddOpen(false)} date={selectedDate} />
          <MonthCalendarSheet
            open={calendarOpen}
            onClose={() => setCalendarOpen(false)}
            date={selectedDate}
            todayStr={todayStr}
            onSelect={selectDay}
          />
        </>
      )}
    </Page>
  );
}
