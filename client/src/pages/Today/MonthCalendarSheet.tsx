import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Sheet } from '@/components/ui/Sheet';
import { ActivityRing } from '@/components/ui/Ring';
import { useOverview } from '@/hooks/useOverview';
import { addMonths, endOfMonth, monthGrid, startOfMonth, weekDays } from '@/lib/week';
import { haptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';

/** A month at a glance: one ring per day; tap one to open it on Today. */
export default function MonthCalendarSheet({ open, onClose, userId, date, todayStr, onSelect }: {
  open: boolean;
  onClose: () => void;
  userId?: number;
  date: string;
  todayStr: string;
  onSelect: (date: string) => void;
}) {
  const { t, i18n } = useTranslation('dashboard');
  const [month, setMonth] = useState(() => startOfMonth(date));
  useEffect(() => { if (open) setMonth(startOfMonth(date)); }, [open, date]);

  const grid = useMemo(() => monthGrid(month), [month]);
  const overview = useOverview({ userId, start: grid[0], end: grid[grid.length - 1], enabled: open });
  const stats = useMemo(() => new Map((overview.data?.dailyStats ?? []).map((s) => [s.date, s])), [overview.data]);
  const goal = overview.data?.dailyGoal ?? null;

  const titleFmt = useMemo(() => new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric', timeZone: 'UTC' }), [i18n.language]);
  const weekdayFmt = useMemo(() => new Intl.DateTimeFormat(i18n.language, { weekday: 'short', timeZone: 'UTC' }), [i18n.language]);
  const longFmt = useMemo(() => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'full', timeZone: 'UTC' }), [i18n.language]);
  const canNext = addMonths(month, 1) <= endOfMonth(todayStr);

  return (
    <Sheet open={open} onClose={onClose} title={t('calendar.title')} data-testid="month-calendar">
      <div className="flex items-center justify-between pb-2">
        <button type="button" aria-label={t('calendar.previousMonth')} onClick={() => setMonth(addMonths(month, -1))} className="press-fade grid size-11 place-items-center text-tint">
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
          const future = day > todayStr;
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
              disabled={future}
              onClick={() => { haptic('select'); onSelect(day); onClose(); }}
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
    </Sheet>
  );
}
