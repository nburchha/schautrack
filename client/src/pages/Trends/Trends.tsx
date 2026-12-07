import { useTranslation } from 'react-i18next';
import { CalendarDays, Target } from 'lucide-react';
import { Page } from '@/components/shell/Page';
import { InsetGroupedList, ListSection, NavigationRow } from '@/components/ui/List';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useOverview } from '@/hooks/useOverview';
import { TRENDS_RANGES, useTrendsStore, type TrendsRange } from '@/stores/trendsStore';
import CaloriesCard from './CaloriesCard';
import WeightCard from './WeightCard';

const RANGE_LABEL: Record<TrendsRange, string> = { 7: 'trends.range.week', 30: 'trends.range.month', 180: 'trends.range.sixMonths' };

/** The Trends tab root: calories and weight over a week, a month or six months, and the way into goal and calendar. */
export default function Trends() {
  const { t } = useTranslation(['dashboard', 'common']);
  const range = useTrendsStore((s) => s.range);
  const setRange = useTrendsStore((s) => s.setRange);
  const overview = useOverview({ range });

  return (
    <Page largeTitle={t('common:nav.trends')} data-testid="trends-page">
      <InsetGroupedList>
        <SegmentedControl
          name="trends-range"
          aria-label={t('dashboard:trends.range.label')}
          value={String(range)}
          onChange={(v) => setRange(Number(v) as TrendsRange)}
          options={TRENDS_RANGES.map((r) => ({ value: String(r), label: t(`dashboard:${RANGE_LABEL[r]}`) }))}
          className="w-full"
        />
        <CaloriesCard range={range} />
        <WeightCard range={range} todayStr={overview.data?.todayStr} />
        <ListSection>
          <NavigationRow to="/trends/goal" icon={Target} iconColor="green" title={t('dashboard:trends.rows.goal')} data-testid="trends-row-goal" />
          <NavigationRow to="/trends/calendar" icon={CalendarDays} iconColor="red" title={t('dashboard:trends.rows.calendar')} data-testid="trends-row-calendar" />
        </ListSection>
      </InsetGroupedList>
    </Page>
  );
}
