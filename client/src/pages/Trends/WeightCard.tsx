import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { getPlan } from '@/api/plan';
import { addDays } from '@/lib/week';
import { formatNumber } from '@/lib/format';
import { useAuthStore } from '@/stores/authStore';
import { Skeleton } from '@/components/ui/Skeleton';
import type { TrendsRange } from '@/stores/trendsStore';
import PlanChart from './goal/PlanChart';
import { weightInsight } from './insights';

/** The weight trend for the chosen span. Reads the planner's series, so it needs no endpoint of its own. */
export default function WeightCard({ range, todayStr }: { range: TrendsRange; todayStr: string | undefined }) {
  const { t } = useTranslation('dashboard');
  const user = useAuthStore((s) => s.user);
  const plan = useQuery({ queryKey: ['plan'], queryFn: getPlan, enabled: !!user });
  const data = plan.data;
  const unit = data?.unit || user?.weightUnit || 'kg';

  const end = todayStr ?? new Date().toLocaleDateString('en-CA');
  const start = addDays(end, -(range - 1));
  const series = useMemo(() => (data?.series ?? []).filter((p) => p.date >= start && p.date <= end), [data, start, end]);
  const insight = useMemo(() => (data ? weightInsight(data.series, start, end) : null), [data, start, end]);

  let sentence: string;
  if (!insight) sentence = series.length > 0 ? t('trends.weight.single', { value: formatNumber(series[series.length - 1]?.weight ?? 0), unit }) : t('trends.weight.empty');
  else if (insight.delta === 0) sentence = t('trends.weight.steady', { days: insight.days, unit });
  else sentence = t(insight.delta < 0 ? 'trends.weight.down' : 'trends.weight.up', { value: formatNumber(Math.abs(insight.delta)), unit, days: insight.days });

  return (
    <section aria-labelledby="trends-weight" className="rounded-cell bg-cell p-4" data-testid="trends-weight">
      <h2 id="trends-weight" className="text-headline">{t('trends.weight.title')}</h2>
      {!data ? (
        <Skeleton className="mt-3 h-16 w-full" />
      ) : (
        <>
          <p className="mt-1 text-subheadline text-label-2" data-testid="trends-weight-insight">{sentence}</p>
          {series.length > 1 && (
            <div className="mt-3">
              <PlanChart variant="spark" series={series} weightUnit={unit} />
            </div>
          )}
        </>
      )}
    </section>
  );
}
