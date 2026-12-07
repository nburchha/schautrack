import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRequireAuth } from '@/hooks/useAuth';
import { getPlan, applyBudget } from '@/api/plan';
import { useToastStore } from '@/stores/toastStore';
import { Badge } from '@/components/ui/Badge';
import { ButtonRow, InsetGroupedList, ListSection, ValueRow } from '@/components/ui/List';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { QueryError } from '@/components/ui/QueryError';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import MetricsForm from './MetricsForm';
import GoalForm from './GoalForm';
import PlanChart from './PlanChart';

type Tone = 'tint' | 'red' | 'gray';

// BMI and body fat read the same way: the healthy middle is tint, the edges are
// neutral, only the far end is red. "essential" is neutral too — it is the floor
// the body needs, not a target.
const BMI_TONE: Record<string, Tone> = { underweight: 'gray', normal: 'tint', overweight: 'gray', obese: 'red' };
const FAT_TONE: Record<string, Tone> = { essential: 'gray', athletic: 'tint', fitness: 'tint', average: 'gray', obese: 'red' };
const TREND_TONE: Record<string, Tone> = { ahead: 'tint', on_track: 'tint', behind: 'gray', stalled: 'gray', wrong_direction: 'red', insufficient_data: 'gray' };
const TREND_KEY: Record<string, string> = {
  ahead: 'plan.trend.ahead',
  on_track: 'plan.trend.onTrack',
  behind: 'plan.trend.behind',
  stalled: 'plan.trend.stalled',
  wrong_direction: 'plan.trend.wrongDirection',
  insufficient_data: 'plan.trend.insufficientData',
};

/**
 * The weight goal: where you are, your details, the goal and pace, the calorie
 * budget it implies, and the chart. One page, reached from Trends (and from
 * Settings › Body and weight goal).
 */
export default function WeightGoalPage() {
  const { t } = useTranslation('dashboard');
  const { user, isLoading: authLoading } = useRequireAuth();
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const [applying, setApplying] = useState(false);

  const { data, isLoading, isError, error, isFetching, refetch } = useQuery({ queryKey: ['plan'], queryFn: getPlan, enabled: !!user });

  if (isError && !data) return <QueryError error={error} onRetry={() => void refetch()} retrying={isFetching} />;
  if (authLoading || isLoading || !data) return <PageSkeleton />;

  // The unit the plan's numbers are in, taken from the payload (#410): the
  // server converts the whole payload and stamps the unit it left it in, so a
  // stale auth context can never label pounds as kilograms.
  const unit = data.unit || user?.weightUnit || 'kg';
  const composition = data.composition;
  const trend = data.trend?.status ? data.trend : null;

  const handleApplyBudget = async () => {
    setApplying(true);
    try {
      await applyBudget();
      void queryClient.invalidateQueries({ queryKey: ['plan'] });
      void queryClient.invalidateQueries({ queryKey: ['weight'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      addToast('success', t('plan.toastBudgetApplied'));
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : t('plan.toastBudgetApplyFailed'));
    }
    setApplying(false);
  };

  // Percent toward goal — works for loss and gain alike, since the sign of
  // (target - start) matches the sign of (current - start) when on track.
  let progressPct: number | null = null;
  if (data.goal && data.currentWeight != null) {
    const span = data.goal.target_weight - data.goal.start_weight;
    if (span !== 0) progressPct = Math.min(Math.max(((data.currentWeight - data.goal.start_weight) / span) * 100, 0), 100);
  }

  let budgetHelp: string;
  if (!data.goal && !data.metrics.complete) budgetHelp = t('plan.budgetHelp.needGoalAndMetrics');
  else if (!data.goal) budgetHelp = t('plan.budgetHelp.needGoal');
  else if (!data.metrics.complete) budgetHelp = t('plan.budgetHelp.needMetrics');
  else budgetHelp = t('plan.budgetHelp.unavailable');

  return (
    <InsetGroupedList className="pb-8" data-testid="weight-goal-page">
      <ListSection header={t('plan.status.title')} data-testid="plan-status">
        <ValueRow
          title={t('plan.status.currentWeightLabel')}
          value={data.currentWeight != null ? `${data.currentWeight.toFixed(1)} ${unit}` : '—'}
        />
        <ValueRow
          title={t('plan.status.bmiLabel')}
          value={
            data.bmi != null ? (
              <span className="inline-flex items-center gap-2">
                <span className="tabular-nums">{data.bmi.toFixed(1)}</span>
                {data.bmiCategory && <Badge tone={BMI_TONE[data.bmiCategory] ?? 'gray'}>{t(`plan.bmiCategory.${data.bmiCategory}`, { defaultValue: data.bmiCategory })}</Badge>}
              </span>
            ) : (
              t('plan.status.addHeightWeight')
            )
          }
        />
        {composition && (
          <ValueRow
            title={t('plan.status.bodyFatLabel')}
            subtitle={
              <>
                {t('plan.status.leanFatSplit', { lean: composition.leanMass.toFixed(1), fat: composition.fatMass.toFixed(1), unit })}
                {/* Say how old the reading is: the percentage is carried forward onto today's weight, so an undated number would pass a months-old measurement off as current. */}
                <span className={cn('block', composition.stale && 'text-orange')}>
                  {t('plan.status.bodyFatMeasured', { date: formatDate(composition.date) })}
                  {composition.stale && <> · {t('plan.status.bodyFatStale', { days: composition.ageDays })}</>}
                </span>
              </>
            }
            value={
              <span className="inline-flex items-center gap-2">
                <span className="tabular-nums">{composition.bodyFatPct.toFixed(1)} %</span>
                {composition.category && <Badge tone={FAT_TONE[composition.category] ?? 'gray'}>{t(`plan.bodyFatCategory.${composition.category}`, { defaultValue: composition.category })}</Badge>}
              </span>
            }
          />
        )}
        <ValueRow
          title={t('plan.status.healthyRangeLabel')}
          value={data.healthyRange ? `${data.healthyRange.min.toFixed(1)}–${data.healthyRange.max.toFixed(1)} ${unit}` : '—'}
        />
      </ListSection>

      <MetricsForm metrics={data.metrics} />

      <GoalForm goal={data.goal} computed={data.computed} warnings={data.warnings} weightUnit={unit} metricsComplete={data.metrics.complete} />

      <ListSection header={t('plan.recommendedBudget.title')} footer={data.computed?.budgetClamped ? t('plan.recommendedBudget.clampedNotice') : undefined} data-testid="plan-budget">
        {data.computed ? (
          <>
            <ValueRow
              title={`${Math.round(data.computed.budgetKcal)} ${t('plan.kcalPerDayUnit')}`}
              subtitle={
                <>
                  {data.currentCalorieGoal != null && <span className="block">{t('plan.recommendedBudget.currentGoalLabel', { value: data.currentCalorieGoal })}</span>}
                  {/* Name the estimator: switching to Katch-McArdle is the payoff for logging body fat, and would otherwise be invisible. When a reading exists but is too old to use, say that too, or the fallback looks like the app ignoring a number that was logged. */}
                  <span className="block">
                    {data.computed.bmrFormula === 'katch_mcardle' && composition
                      ? t('plan.recommendedBudget.formulaKatch', { lean: composition.leanMass.toFixed(1), unit })
                      : composition?.stale
                        ? t('plan.recommendedBudget.formulaMifflinStale', { days: composition.ageDays })
                        : t('plan.recommendedBudget.formulaMifflin')}
                  </span>
                </>
              }
            />
            <ButtonRow title={t('plan.recommendedBudget.applyButton')} onClick={() => void handleApplyBudget()} loading={applying} data-testid="plan-apply-budget" />
          </>
        ) : (
          <p className="px-4 py-3 text-subheadline text-label-2">{budgetHelp}</p>
        )}
      </ListSection>

      <div className="rounded-cell bg-cell p-3">
        <PlanChart
          variant="full"
          series={data.series}
          planCurve={data.computed?.planCurve ?? []}
          targetWeight={data.goal?.target_weight ?? null}
          showBodyFat
          healthyRange={data.healthyRange}
          weightUnit={unit}
        />
      </div>

      {data.goal && (
        <ListSection header={t('plan.progress.title')} data-testid="plan-progress">
          {progressPct != null && (
            <div className="px-4 py-3">
              <p className="mb-1.5 text-footnote text-label-2">{t('plan.percentToGoal', { percent: progressPct.toFixed(0) })}</p>
              <div className="h-2 overflow-hidden rounded-full bg-fill-2" role="progressbar" aria-valuenow={Math.round(progressPct)} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-tint transition-[width] duration-300" style={{ width: `${progressPct}%` }} />
              </div>
            </div>
          )}
          {trend && (
            <ValueRow
              title={t(TREND_KEY[trend.status] ?? 'plan.trend.insufficientData')}
              value={<Badge dot tone={TREND_TONE[trend.status] ?? 'gray'} />}
              subtitle={trend.projectedDate ? t('plan.progress.projectedLabel', { date: trend.projectedDate }) : undefined}
              data-testid="plan-trend"
            />
          )}
        </ListSection>
      )}

      <p className="px-4 text-center text-footnote text-label-2">{data.disclaimer}</p>
    </InsetGroupedList>
  );
}
