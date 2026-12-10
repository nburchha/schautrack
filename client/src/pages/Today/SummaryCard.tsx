import { Zap } from 'lucide-react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { DayGoal } from '@/types';
import { MACRO_LABELS, type MacroKey } from '@/lib/macros';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ActivityRing } from '@/components/ui/Ring';
import { EmptyState } from '@/components/ui/EmptyState';

interface Props {
  /** The Tagesziel of the shown day for the viewed account (`goal` of GET /entries/day). */
  goal: DayGoal;
  /** Calories eaten on that day. */
  eatenCalories: number;
  /** Grams eaten per macro on that day; a missing key counts as 0. */
  macroTotals: Record<string, number>;
  /** The day went over the goal by more than the account's threshold: the one case the ring turns red. */
  overThreshold?: boolean;
  /**
   * Opens the goal adjustment for this day. Without it the card is read-only
   * and is not a button (a linked account's day).
   */
  onEdit?: () => void;
  /**
   * The shown day is still loading. `goal` only supplies the card's shape (what is
   * tracked) so it stays mounted and the rings sweep in when the day arrives;
   * its numbers are never shown, and the card is not editable.
   */
  loading?: boolean;
}

const RING_VAR: Record<string, string> = {
  protein: 'var(--protein)',
  carbs: 'var(--carbs)',
  fat: 'var(--fat)',
  fiber: 'var(--fiber)',
};
const TEXT_COLOR: Record<string, string> = {
  protein: 'text-macro-protein',
  carbs: 'text-macro-carbs',
  fat: 'text-macro-fat',
  fiber: 'text-macro-fiber',
};

const label = (key: string) => MACRO_LABELS[key as MacroKey]?.label || key;

/**
 * The day at a glance: a big calorie ring, the remaining budget and a mini ring
 * per tracked macro. Only the SELECTED day's goal is ever shown (the caller
 * passes none while a neighbouring day loads).
 *
 * Colour never signals a miss, with two deliberate exceptions the e2e panel
 * allowlist names: "N kcal over" and a calorie ring past its threshold. A
 * min-goal that is not reached yet is no failure at midday, so macros never
 * turn red.
 */
export default function SummaryCard({ goal, eatenCalories, macroTotals, overThreshold, onEdit, loading }: Props) {
  const { t } = useTranslation('dashboard');
  // Sugar stays a Settings option and is never part of this card.
  const macros = goal.enabledMacros.filter((k) => k !== 'sugar');
  const calorieGoal = goal.calories && goal.calories > 0 ? goal.calories : null;

  if (!goal.caloriesEnabled && macros.length === 0) {
    return (
      <EmptyState
        title={t('dashboard.noNutrientsTracked')}
        action={<Link to="/settings/tracking" className="text-body text-tint no-underline">{t('dashboard.enableTrackingLink')}</Link>}
      />
    );
  }

  const remaining = !loading && calorieGoal != null ? calorieGoal - eatenCalories : null;
  const ringGoal = loading ? null : calorieGoal;
  const eaten = (key: string) => macroTotals[key] || 0;

  return (
    <section
      aria-label={t('todayPanel.title')}
      aria-busy={loading || undefined}
      data-testid={loading ? 'today-panel-skeleton' : 'today-panel'}
      className="relative flex flex-col gap-4 rounded-cell bg-cell p-5"
    >
      {goal.caloriesEnabled && (
        <div className="flex items-center gap-5">
          <ActivityRing value={eatenCalories} goal={ringGoal} color={overThreshold ? 'var(--red)' : 'var(--tint)'} size={112} strokeWidth={13}>
            <span
              data-testid={loading ? undefined : 'today-eaten'}
              className={cn('font-bold tabular-nums text-label', formatNumber(eatenCalories).length >= 5 ? 'text-title2' : 'text-title1')}
            >
              {loading ? '–' : formatNumber(eatenCalories)}
            </span>
            <span className="mt-1 text-caption1 text-label-2">kcal</span>
          </ActivityRing>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {calorieGoal != null ? (
              <span data-testid={loading ? undefined : 'today-goal'} className="text-subheadline tabular-nums text-label-2">
                {loading ? '\u00a0' : t('todayPanel.ofGoal', { goal: formatNumber(calorieGoal) })}
              </span>
            ) : (
              <span className="text-subheadline text-label-2">kcal</span>
            )}
            {loading && calorieGoal != null && <span aria-hidden="true" className="text-headline">&nbsp;</span>}
            {remaining != null && (
              <span
                data-testid="today-remaining"
                className={cn('text-headline tabular-nums', remaining >= 0 ? 'text-label' : 'text-red')}
              >
                {remaining >= 0
                  ? t('todayPanel.kcalLeft', { amount: formatNumber(remaining) })
                  : t('todayPanel.kcalOver', { amount: formatNumber(-remaining) })}
              </span>
            )}
            {goal.adjusted && !loading && (
              <p
                data-testid="today-adjusted"
                className="mt-1 inline-flex w-fit max-w-full items-center gap-1.5 rounded-full bg-tint-soft px-2.5 py-1 text-caption1 text-tint"
              >
                <Zap aria-hidden="true" className="size-3 shrink-0" fill="currentColor" />
                <span className="min-w-0 truncate">
                  {goal.reason ? t('todayPanel.adjustedReason', { reason: goal.reason }) : t('todayPanel.adjusted')}
                </span>
                {goal.baseCalories != null && (
                  <span className="shrink-0 tabular-nums opacity-80">· {t('todayPanel.base', { calories: formatNumber(goal.baseCalories) })}</span>
                )}
              </p>
            )}
          </div>
        </div>
      )}

      {macros.length > 0 && (
        <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(macros.length, 4)}, minmax(0, 1fr))` }}>
          {macros.map((key) => {
            const g = goal.macroGoals[key];
            const testId = key === 'fiber' ? 'today-fiber' : `today-macro-${key}`;
            return (
              <div key={key} data-testid={loading ? undefined : testId} className="flex min-w-0 flex-col items-center gap-1.5 text-center">
                <ActivityRing value={eaten(key)} goal={loading ? null : (g ?? null)} color={RING_VAR[key] ?? 'var(--tint)'} size={44} strokeWidth={6} />
                <div className={cn('text-caption2 font-bold uppercase tracking-wider', TEXT_COLOR[key])}>{label(key)}</div>
                <div className="whitespace-nowrap text-caption1 font-semibold tabular-nums text-label-2">
                  {loading ? '\u00a0' : g ? t('todayPanel.gramsOfGoal', { eaten: eaten(key), goal: g }) : t('todayPanel.grams', { eaten: eaten(key) })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {onEdit && !loading && (
        <button
          type="button"
          data-testid="today-edit"
          aria-label={t('todayPanel.editGoal')}
          onClick={onEdit}
          className="press-fade absolute inset-0 rounded-cell"
        />
      )}
    </section>
  );
}
