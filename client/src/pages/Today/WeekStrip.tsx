import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { motion, useReducedMotion, type PanInfo } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useOverview } from '@/hooks/useOverview';
import { ActivityRing } from '@/components/ui/Ring';
import { addDays, startOfWeek, weekDays } from '@/lib/week';
import { haptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';

const SWIPE_DISTANCE = 50;

/**
 * Monday-first week, one mini ring per day (its calories against the day's
 * goal). Tap a day to show it; swipe or use the chevrons to change week. Days
 * after today are disabled — there is nothing to log in the future.
 */
export default function WeekStrip({ userId, date, todayStr, onSelect, 'data-testid': testId = 'week-strip' }: {
  userId?: number;
  date: string;
  todayStr: string;
  onSelect: (date: string) => void;
  'data-testid'?: string;
}) {
  const { t, i18n } = useTranslation('dashboard');
  const reduceMotion = useReducedMotion();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(date));

  // Follow the selected day when it leaves the visible week (the calendar sheet, a deep link).
  useEffect(() => {
    setWeekStart((current) => (date >= current && date <= addDays(current, 6) ? current : startOfWeek(date)));
  }, [date]);

  const days = useMemo(() => weekDays(weekStart), [weekStart]);
  const start = days[0] as string;
  const end = days[6] as string;
  const overview = useOverview({ userId, start, end });
  const stats = useMemo(() => new Map((overview.data?.dailyStats ?? []).map((s) => [s.date, s])), [overview.data]);
  const goal = overview.data?.dailyGoal ?? null;

  const weekdayFmt = useMemo(() => new Intl.DateTimeFormat(i18n.language, { weekday: 'narrow', timeZone: 'UTC' }), [i18n.language]);
  const longFmt = useMemo(() => new Intl.DateTimeFormat(i18n.language, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }), [i18n.language]);

  const canGoNext = addDays(start, 7) <= todayStr;
  const shift = (weeks: number) => {
    haptic('select');
    setWeekStart(addDays(start, weeks * 7));
  };
  const onDragEnd = (_: PointerEvent, info: PanInfo) => {
    if (info.offset.x > SWIPE_DISTANCE) shift(-1);
    else if (info.offset.x < -SWIPE_DISTANCE && canGoNext) shift(1);
  };

  return (
    <div data-testid={testId} className="flex items-center gap-1">
      <button
        type="button"
        data-testid="week-prev"
        aria-label={t('week.previous')}
        onClick={() => shift(-1)}
        className="press-fade grid size-9 shrink-0 place-items-center rounded-full text-label-2 lg:size-8"
      >
        <ChevronLeft aria-hidden="true" className="size-5" />
      </button>
      <motion.div
        className="grid min-w-0 flex-1 grid-cols-7 touch-pan-y"
        drag={reduceMotion ? false : 'x'}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.2}
        dragSnapToOrigin
        onDragEnd={onDragEnd}
      >
        {days.map((day) => {
          const stat = stats.get(day);
          const future = day > todayStr;
          const selected = day === date;
          const over = stat?.overThreshold;
          return (
            <button
              key={day}
              type="button"
              data-testid={`week-day-${day}`}
              data-selected={selected || undefined}
              data-over={over || undefined}
              data-total={stat?.total ?? 0}
              aria-pressed={selected}
              aria-label={longFmt.format(new Date(`${day}T00:00:00Z`))}
              aria-current={day === todayStr ? 'date' : undefined}
              disabled={future}
              onClick={() => { haptic('select'); onSelect(day); }}
              className="press-fade flex min-h-[64px] flex-col items-center justify-center gap-1 disabled:opacity-35"
            >
              <span className="text-caption1 uppercase text-label-2">{weekdayFmt.format(new Date(`${day}T00:00:00Z`))}</span>
              <ActivityRing value={stat?.total ?? 0} goal={goal} color={over ? 'var(--red)' : 'var(--tint)'} size={34} strokeWidth={4}>
                <span className={cn('text-caption1 font-semibold tabular-nums', selected ? 'text-tint' : 'text-label')}>
                  {Number(day.slice(8, 10))}
                </span>
              </ActivityRing>
              <span aria-hidden="true" className={cn('size-1 rounded-full', selected ? 'bg-tint' : 'bg-transparent')} />
            </button>
          );
        })}
      </motion.div>
      <button
        type="button"
        data-testid="week-next"
        aria-label={t('week.next')}
        disabled={!canGoNext}
        onClick={() => shift(1)}
        className="press-fade grid size-9 shrink-0 place-items-center rounded-full text-label-2 disabled:opacity-30 lg:size-8"
      >
        <ChevronRight aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}
