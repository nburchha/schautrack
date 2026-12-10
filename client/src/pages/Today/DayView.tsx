import { useState } from 'react';
import { useDayData } from '@/hooks/useDayData';
import { useDashboardConfig } from '@/hooks/useDashboardConfig';
import { useAuth } from '@/hooks/useAuth';
import { QueryError } from '@/components/ui/QueryError';
import type { Entry, LinkShares } from '@/types';
import WeekStrip from './WeekStrip';
import SummaryCard from './SummaryCard';
import EntrySections from './EntrySections';
import TodosSection from './TodosSection';
import NoteRow from './NoteRow';
import BodySection from './BodySection';
import { onDemand } from '@/lib/onDemand';

const AdjustmentSheet = onDemand(() => import('./AdjustmentSheet'), /^\/today$/);

const ALL_SHARED: LinkShares = { nutrition: true, weight: true, todos: true, notes: true, savedfoods: true };

/**
 * One day of one account: the week strip, the summary, the meals, todos, note
 * and weigh-in. It is the whole Today screen for your own account, and the body
 * of a linked person's page — there `canEdit` is false, `shares` limits it to
 * what they chose to share, and nothing offers to add or change anything.
 */
export default function DayView({ userId, date, onSelectDate, canEdit, shares = ALL_SHARED, entryHref, onAdd }: {
  userId: number;
  date: string;
  onSelectDate: (date: string) => void;
  canEdit: boolean;
  shares?: LinkShares;
  entryHref: (entry: Entry) => string;
  onAdd?: () => void;
}) {
  const { user } = useAuth();
  const config = useDashboardConfig();
  const day = useDayData({ userId, date, nutrition: shares.nutrition, weight: shares.weight });
  const [goalOpen, setGoalOpen] = useState(false);

  const todayStr = config.data?.todayStr ?? new Date().toLocaleDateString('en-CA');
  const show = (cat: keyof LinkShares) => canEdit || shares[cat];

  if (shares.nutrition && day.isError && !day.goal && day.entries.length === 0) {
    return <QueryError error={day.error} onRetry={() => void day.refetch()} />;
  }

  return (
    <div className="flex flex-col gap-5" data-testid="day-view">
      <WeekStrip userId={canEdit ? undefined : userId} date={date} todayStr={todayStr} onSelect={onSelectDate} />

      {show('nutrition') && (
        day.goal ? (
          <SummaryCard
            goal={day.goal}
            eatenCalories={day.total}
            macroTotals={day.macroTotals}
            overThreshold={day.goal.calories ? day.total > day.goal.calories * (1 + day.goal.goalThreshold / 100) : false}
            onEdit={canEdit ? () => setGoalOpen(true) : undefined}
          />
        ) : day.loadingGoal ? (
          <SummaryCard loading goal={day.loadingGoal} eatenCalories={0} macroTotals={{}} />
        ) : (
          <div data-testid="today-panel-skeleton" aria-hidden="true" className="min-h-48 animate-pulse rounded-cell bg-fill-3" />
        )
      )}

      {canEdit && day.goal && (
        <AdjustmentSheet
          open={goalOpen}
          onClose={() => setGoalOpen(false)}
          goal={day.goal}
          autoCalcCalories={config.data?.autoCalcCalories ?? false}
        />
      )}

      {show('nutrition') && day.goal && (
        <EntrySections
          entries={day.entries}
          enabledMacros={day.goal.enabledMacros}
          caloriesEnabled={day.goal.caloriesEnabled}
          canEdit={canEdit}
          viewUserId={canEdit ? undefined : userId}
          entryHref={entryHref}
          onAdd={canEdit ? onAdd : undefined}
        />
      )}

      {show('todos') && <TodosSection date={date} userId={userId} canEdit={canEdit} timezone={config.data?.timeZone ?? 'UTC'} />}
      {show('notes') && <NoteRow date={date} userId={userId} canEdit={canEdit} />}
      {show('weight') && (
        <BodySection
          date={date}
          entry={day.weight}
          lastEntry={day.lastWeight}
          unit={config.data?.weightUnit ?? 'kg'}
          canEdit={canEdit}
          bodyFatEnabled={canEdit ? !!user?.bodyFatEnabled : day.weight?.body_fat != null}
        />
      )}
    </div>
  );
}
