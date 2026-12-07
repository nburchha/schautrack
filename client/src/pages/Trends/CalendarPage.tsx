import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import MonthCalendar from '@/components/MonthCalendar';
import { useOverview } from '@/hooks/useOverview';
import { addDays } from '@/lib/week';
import { TRENDS_RANGES } from '@/stores/trendsStore';

const KEEP_DAYS = TRENDS_RANGES[TRENDS_RANGES.length - 1];

/** Month by month, one ring per day; a tap opens the day on Today. Goes back as far as Trends does (six months). */
export default function CalendarPage() {
  const { t } = useTranslation('dashboard');
  const navigate = useNavigate();
  const overview = useOverview({ range: 7 });
  const todayStr = overview.data?.todayStr ?? new Date().toLocaleDateString('en-CA');
  return (
    <div className="flex flex-col gap-3 pb-8" data-testid="trends-calendar">
      <div className="rounded-cell bg-cell p-4">
        <MonthCalendar
          date={todayStr}
          todayStr={todayStr}
          minDate={addDays(todayStr, -(KEEP_DAYS - 1))}
          onSelect={(d) => navigate(`/today?date=${d}`)}
        />
      </div>
      <p className="px-4 text-footnote text-label-2">{t('trends.calendar.hint')}</p>
    </div>
  );
}
