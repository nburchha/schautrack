import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ActivityRing } from '@/components/ui/Ring';
import { useOverview } from '@/hooks/useOverview';
import { addMonths, endOfMonth, monthGrid, startOfMonth, weekDays } from '@/lib/week';
import { haptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';

/**
 * A month at a glance: one ring per day, red past the goal threshold. Shared by
 * the calendar sheet on Today and the Calendar page under Trends.
 *
 * Days after today, and days before `minDate` (Trends only keeps six months),
 * are disabled; paging stops at the same bounds.
 */
export default function MonthCalendar({ userId, date, todayStr, minDate, active = true, onSelect }: {
  userId?: number;
  /** The selected day, which also decides the first month shown. */
  date: string;
  todayStr: string;
  minDate?: string;
  /** False while the surrounding sheet is closed, so no request is made for nothing. */
  active?: boolean;
  onSelect: (date: string) => void;
}) {
  const { t, i18n } = useTranslation('dashboard');
  const [month, setMonth] = useState(() => startOfMonth(date));
  useEffect(() => { if (active) setMonth(startOfMonth(date)); }, [active, date]);

  const grid = useMemo(() => monthGrid(month), [month]);
  const overview = useOverview({ userId, start: grid[0], end: grid[grid.length - 1], enabled: active });
  const stats = useMemo(() => new Map((overview.data?.dailyStats ?? []).map((s) => [s.date, s])), [overview.data]);
  const goal = overview.data?.dailyGoal ?? null;

  const titleFmt = useMemo(() => new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric', timeZone: 'UTC' }), [i18n.language]);
  const weekdayFmt = useMemo(() => new Intl.DateTimeFormat(i18n.language, { weekday: 'short', timeZone: 'UTC' }), [i18n.language]);
  const longFmt = useMemo(() => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'full', timeZone: 'UTC' }), [i18n.language]);
  const canNext = addMonths(month, 1) <= endOfMonth(todayStr);
  const canPrev = !minDate || endOfMonth(addMonths(month, -1)) >= minDate;

  return (
    <div data-testid="month-grid">
      <div className="flex items-center justify-between pb-2">
        <button type="button" aria-label={t('calendar.previousMonth')} disabled={!canPrev} onClick={() => setMonth(addMonths(month, -1))} className="press-fade grid size-11 place-items-center text-tint disabled:opacity-30">
          <ChevronLeft aria-hidden="true" className="size-5" />
        </button>
        <h3 className="text-headline" aria-live="polite">{titleFmt.format(new Date(`${month}T00:00:00Z`))}</h3>
        <button type="button" aria-label={t('calendar.nextMonth')} disabled={!canNext} onClick={() => setMonth(addMonths(month, 1))} className="press-fade grid size-11 place-items-center text-tint disabled:opacity-30">
          <ChevronRight aria-hidden="true" className="size-5" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-y-1" role="grid">
        {weekDays(month).map((d) => (
          <div key={d} role="columnheader" className="pb-1 text-center text-caption1 uppercase text-label-2">
            {weekdayFmt.format(new Date(`${d}T00:00:00Z`))}
          </div>
        ))}
        {grid.map((day) => {
          const inMonth = day.slice(0, 7) === month.slice(0, 7);
          const unavailable = day > todayStr || (minDate != null && day < minDate);
          const stat = stats.get(day);
          const selected = day === date;
          return (
            <button
              key={day}
              type="button"
              role="gridcell"
              data-testid={`calendar-day-${day}`}
              aria-selected={selected}
              aria-label={longFmt.format(new Date(`${day}T00:00:00Z`))}
              disabled={unavailable}
              onClick={() => { haptic('select'); onSelect(day); }}
              className={cn('press-fade flex flex-col items-center justify-center py-1 disabled:opacity-30', !inMonth && 'opacity-40')}
            >
              <ActivityRing value={stat?.total ?? 0} goal={goal} color={stat?.overThreshold ? 'var(--red)' : 'var(--tint)'} size={38} strokeWidth={4}>
                <span className={cn('text-footnote tabular-nums', selected ? 'font-bold text-tint' : day === todayStr ? 'font-semibold text-tint' : 'text-label')}>
                  {Number(day.slice(8, 10))}
                </span>
              </ActivityRing>
            </button>
          );
        })}
      </div>
    </div>
  );
}
