import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useOverview } from '@/hooks/useOverview';
import { formatDate, formatNumber } from '@/lib/format';
import { Skeleton } from '@/components/ui/Skeleton';
import type { TrendsRange } from '@/stores/trendsStore';
import BarChart from './BarChart';
import { buildBars, caloriesInsight, type DayBar } from './insights';

/** Calories per day for the chosen span, with one sentence saying what the bars add up to. */
export default function CaloriesCard({ range }: { range: TrendsRange }) {
  const { t } = useTranslation('dashboard');
  const navigate = useNavigate();
  const overview = useOverview({ range });
  const data = overview.data;

  const bars = useMemo(
    () => (data ? buildBars(data.dailyStats, data.range.start, data.range.end, data.todayStr) : []),
    [data],
  );
  const insight = useMemo(() => caloriesInsight(bars), [bars]);

  const barLabel = (bar: DayBar) => {
    const day = formatDate(bar.date, undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    return bar.total == null ? t('trends.calories.barNone', { date: day }) : t('trends.calories.bar', { date: day, kcal: formatNumber(Math.round(bar.total)) });
  };

  return (
    <section aria-labelledby="trends-calories" className="rounded-cell bg-cell p-4" data-testid="trends-calories">
      <h2 id="trends-calories" className="text-headline">{t('trends.calories.title')}</h2>
      {!data ? (
        <Skeleton className="mt-3 h-[168px] w-full" />
      ) : (
        <>
          <p className="mt-1 text-subheadline text-label-2" data-testid="trends-calories-insight">
            {insight.average == null
              ? t('trends.calories.empty')
              : t('trends.calories.insight', { avg: formatNumber(insight.average), onTarget: insight.onTargetDays, logged: insight.loggedDays })}
          </p>
          <div className="mt-3">
            <BarChart
              bars={bars}
              goal={data.dailyGoal}
              goalLabel={data.dailyGoal ? t('trends.calories.goalLine', { kcal: formatNumber(data.dailyGoal) }) : t('trends.calories.title')}
              barLabel={barLabel}
              onSelect={(date) => navigate(`/today?date=${date}`)}
            />
          </div>
          {data.dailyGoal != null && data.dailyGoal > 0 && (
            <p className="mt-1 text-footnote text-label-2">{t('trends.calories.goalLine', { kcal: formatNumber(data.dailyGoal) })}</p>
          )}
        </>
      )}
    </section>
  );
}
