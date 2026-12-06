import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { useRequireAuth } from '@/hooks/useAuth';
import { getDashboard, getDayEntries } from '@/api/entries';
import { getWeightDay } from '@/api/weight';
import { useDashboardStore } from '@/stores/dashboardStore';
import { formatDate } from '@/lib/format';
import { QueryError } from '@/components/ui/QueryError';
import { SectionLabel } from '@/components/ui/SectionLabel';
import { Sheet } from '@/components/ui/Sheet';
import { Fab } from '@/components/ui/Fab';
import TodayPanel from './TodayPanel';
import AdjustmentSheet from './AdjustmentSheet';
import EntryForm from './EntryForm';
import SavedFoodsRow from './SavedFoodsRow';
import Timeline from './Timeline';
import EntryList from './EntryList';
import WeightRow from './WeightRow';
import PlanCard from './PlanCard';
import TodoList from './TodoList';
import NoteEditor from './NoteEditor';
import { PageSkeleton } from '@/components/ui/Skeleton';

export default function Dashboard() {
  const { t } = useTranslation('dashboard');
  const queryClient = useQueryClient();
  const { user, isLoading: authLoading } = useRequireAuth();
  const dateInputRef = useRef<HTMLInputElement>(null);
  const { selectedDate, currentUserId, currentLabel, canEdit, rangePreset, rangeStart, rangeEnd, selectUser, selectDay } = useDashboardStore();
  const [addOpen, setAddOpen] = useState(false);

  // The installed app's "Add food" shortcut opens /dashboard?add=1: open the add
  // sheet once and drop the flag so a reload or back-navigation doesn't reopen it.
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get('add') !== '1') return;
    setAddOpen(true);
    const next = new URLSearchParams(searchParams);
    next.delete('add');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);
  const [goalOpen, setGoalOpen] = useState(false);

  // Fetch dashboard data
  const { data: dashboard, isLoading, isError, error, isFetching, refetch } = useQuery({
    queryKey: ['dashboard', rangePreset, rangeStart, rangeEnd],
    queryFn: () => getDashboard({
      range: rangePreset || undefined,
      start: rangeStart || undefined,
      end: rangeEnd || undefined,
    }),
    enabled: !!user,
    placeholderData: keepPreviousData,
  });

  // Set self as current user on first load
  useEffect(() => {
    if (dashboard && !currentUserId) {
      selectUser(dashboard.user.id, t('store.you'), true);
      selectDay(dashboard.selectedDate);
    }
  }, [dashboard, currentUserId, selectUser, selectDay, t]);

  const effectiveUserId = currentUserId || dashboard?.user.id;
  const activeView = dashboard?.sharedViews.find((v) => v.userId === effectiveUserId);
  // Self-view always shows everything (canEdit); a friend view shows only shared categories.
  const showCat = (cat: 'nutrition' | 'weight' | 'todos' | 'notes') =>
    canEdit || !!activeView?.shares?.[cat];

  // Switching DAY keeps the previous day on screen while the next loads (no
  // flicker), but switching ACCOUNT must not: it would show one account's goal
  // and entries under another's name. Both keys are [name, userId, date].
  const keepSameUser = <T,>(prev: T | undefined, prevQuery?: { queryKey: readonly unknown[] }) =>
    prevQuery?.queryKey[1] === effectiveUserId ? prev : undefined;

  // Fetch entries for selected day
  const { data: dayData, isPending: dayPending, isPlaceholderData: dayIsPlaceholder } = useQuery({
    queryKey: ['day-entries', effectiveUserId, selectedDate],
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- `enabled` below gates this queryFn on effectiveUserId being set
    queryFn: () => getDayEntries(effectiveUserId!, selectedDate),
    enabled: !!effectiveUserId && !!selectedDate,
    placeholderData: keepSameUser,
  });

  // Fetch weight for selected day
  const { data: weightData } = useQuery({
    queryKey: ['weight', effectiveUserId, selectedDate],
    queryFn: () => getWeightDay(selectedDate, effectiveUserId),
    enabled: !!effectiveUserId && !!selectedDate,
    placeholderData: keepSameUser,
  });

  // Totals of the selected day come from the same response as its goal, so the
  // panel never pairs one day's entries with another day's Tagesziel.
  const selectedTotal = useMemo(
    () => (dayData?.entries ?? []).reduce((sum, e) => sum + (e.amount || 0), 0),
    [dayData?.entries],
  );

  const selectedMacroTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const e of dayData?.entries ?? []) {
      if (e.macros) {
        for (const [key, val] of Object.entries(e.macros)) {
          if (val != null) totals[key] = (totals[key] || 0) + val;
        }
      }
    }
    return totals;
  }, [dayData?.entries]);

  // Placeholder data from a neighbouring day is never presented as this day's goal.
  const dayGoal = dayData?.goal?.date === selectedDate ? dayData.goal : undefined;

  if (isError && !dashboard) {
    return <QueryError error={error} onRetry={() => refetch()} retrying={isFetching} />;
  }

  if (authLoading || isLoading || !dashboard) {
    return <PageSkeleton />;
  }

  // Mobile browsers open the native calendar when a date input is tapped, but
  // desktop Chrome/Firefox only open it from the input's indicator button —
  // which is invisible on this ghost pill. Without showPicker(), clicking the
  // pill on a desktop just focuses an input nobody can see. focus() is the
  // fallback for browsers without showPicker, and for the NotAllowedError it
  // throws outside a user gesture.
  const openDatePicker = () => {
    const el = dateInputRef.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* No page title: the nav already names this page, and the pill below
          carries the only thing the heading added — which day you are looking
          at. It reads "Today" for today and the date otherwise. */}
      <header className="flex items-center justify-end px-1 pt-1">
        {/* Ghost date pill: the real (transparent) input sits on top so keyboard
            entry and the aria-label keep working, and onClick calls showPicker()
            so the calendar opens on desktop too — see openDatePicker. */}
        <div className="relative inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[13px] text-muted-foreground transition-colors hover:border-white/20 hover:text-foreground">
          <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" />
          </svg>
          <span className="tabular-nums">
            {selectedDate === dashboard.todayStr
              ? t('dashboard.todayLabel')
              : formatDate(`${selectedDate}T00:00:00`, undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
          </span>
          <input
            ref={dateInputRef}
            type="date"
            aria-label={t('entries.entryDateAriaLabel')}
            className="absolute inset-0 cursor-pointer opacity-0"
            value={selectedDate}
            onClick={openDatePicker}
            onChange={(e) => e.target.value && selectDay(e.target.value)}
          />
        </div>
      </header>

      {/* The panel only ever shows the goal OF the selected day. While the next
          day (or account) is still loading, a same-height skeleton holds the
          space so the page below does not jump. */}
      {showCat('nutrition') && dayGoal && (
        <TodayPanel
          goal={dayGoal}
          eatenCalories={selectedTotal}
          macroTotals={selectedMacroTotals}
          onEdit={canEdit ? () => setGoalOpen(true) : undefined}
        />
      )}
      {showCat('nutrition') && !dayGoal && (dayPending || dayIsPlaceholder) && (
        <div data-testid="today-panel-skeleton" aria-hidden="true" className="surface min-h-48 animate-pulse" />
      )}

      {/* Own account only: a linked account's goals are read-only. */}
      {canEdit && dayGoal && (
        <AdjustmentSheet
          open={goalOpen}
          onClose={() => setGoalOpen(false)}
          goal={dayGoal}
          autoCalcCalories={dashboard.autoCalcCalories}
        />
      )}

      {/* One add-food flow at every width: the FAB opens the sheet, which is a
          bottom sheet on mobile and a centered dialog on desktop. Desktop used
          to get an always-open inline form instead; two flows meant two sets of
          behaviour to keep in step for no gain. */}
      {canEdit && (
        <>
          <Fab aria-label={t('entries.addFood')} onClick={() => setAddOpen(true)} />
          <Sheet open={addOpen} onClose={() => setAddOpen(false)} title={t('entries.addFood')}>
            <SavedFoodsRow selectedDate={selectedDate} onTracked={() => setAddOpen(false)} />
            <EntryForm
              selectedDate={selectedDate}
              caloriesEnabled={dashboard.caloriesEnabled}
              autoCalcCalories={dashboard.autoCalcCalories}
              enabledMacros={dashboard.enabledMacros}
              hasAiEnabled={dashboard.hasAiEnabled}
              aiUsage={dashboard.aiUsage}
              aiProviderName={dashboard.aiProviderName}
              onSubmit={() => {
                setAddOpen(false);
                // Refresh locally as well as via the entry-change SSE echo. The
                // echo alone is not enough: it only reaches this tab if the write
                // and the open stream were served by the same instance, so behind
                // a load balancer the entry would often not appear until reload.
                // TanStack dedupes the echo's invalidation into this refetch when
                // both land together, so the cost is not a guaranteed double-fetch.
                queryClient.invalidateQueries({ queryKey: ['dashboard'] });
                queryClient.invalidateQueries({ queryKey: ['day-entries'] });
              }}
            />
          </Sheet>
        </>
      )}

      <Timeline
        sharedViews={dashboard.sharedViews}
        range={dashboard.range}
        todayStr={dashboard.todayStr}
      />

      {effectiveUserId && selectedDate && showCat('todos') && (
        <TodoList
          date={selectedDate}
          userId={effectiveUserId}
          canEdit={canEdit}
          timezone={dashboard?.timeZone || 'UTC'}
        />
      )}

      {effectiveUserId && selectedDate && showCat('notes') && (
        <NoteEditor
          date={selectedDate}
          userId={effectiveUserId}
          canEdit={canEdit}
        />
      )}

      {showCat('nutrition') && (
        <section className="surface p-4">
          <SectionLabel right={<span className="min-w-0 truncate text-xs text-muted-foreground">{t('dashboard.entriesDateAndLabel', { date: selectedDate, label: currentLabel })}</span>}>
            {t('dashboard.entriesSectionTitle')}
          </SectionLabel>
          <EntryList
            entries={dayData?.entries || []}
            canEdit={canEdit}
            viewUserId={canEdit ? undefined : effectiveUserId}
            enabledMacros={dashboard.enabledMacros}
            caloriesEnabled={dashboard.caloriesEnabled}
            autoCalcCalories={dashboard.autoCalcCalories}
          />
        </section>
      )}

      {showCat('weight') && (
        <WeightRow
          weightEntry={weightData?.entry || null}
          lastWeightEntry={weightData?.lastWeight || null}
          weightUnit={dashboard.weightUnit}
          canEdit={canEdit}
          selectedDate={selectedDate}
          bodyFatEnabled={!!user?.bodyFatEnabled}
        />
      )}

      {canEdit && <PlanCard weightUnit={dashboard.weightUnit} />}
    </div>
  );
}
