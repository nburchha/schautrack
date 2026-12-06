import { useMemo } from 'react';
import { niceTicks } from '@/lib/chartScale';
import { formatDate, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { DayBar } from './insights';

const W = 320;
const H = 168;
const PLOT_TOP = 8;
const PLOT_BOTTOM = H - 22; // room for the date labels
const LABEL_COUNT = 4;

/**
 * One bar per day, drawn from nothing but SVG.
 *
 *  - A day with no entries is a gap — nothing is drawn — not a zero-height bar,
 *    which would read as "ate nothing".
 *  - Today is lighter: it is still being filled, and the insight leaves it out.
 *  - Past the goal threshold the bar turns red; the dashed line is the goal.
 *  - Every day, gap or not, is a tap target that opens that day.
 *
 * Keyboard users get a button per bar up to a month; beyond that (a half year
 * is ~180 slivers) the Calendar row is the accessible way in.
 */
export default function BarChart({ bars, goal, onSelect, barLabel, goalLabel }: {
  bars: DayBar[];
  goal: number | null;
  onSelect: (date: string) => void;
  /** Accessible name of a bar ("Tue, Jan 6: 1,820 kcal" / "…: no entries"). */
  barLabel: (bar: DayBar) => string;
  goalLabel?: string;
}) {
  const max = useMemo(() => {
    const top = Math.max(goal ?? 0, ...bars.map((b) => b.total ?? 0));
    return top > 0 ? top * 1.12 : 1;
  }, [bars, goal]);
  const ticks = useMemo(() => niceTicks(0, max, 4).filter((t) => t > 0), [max]);
  const n = Math.max(bars.length, 1);
  const step = W / n;
  const barW = Math.max(step * (n > 60 ? 0.62 : 0.56), 1.2);
  const y = (v: number) => PLOT_BOTTOM - (v / max) * (PLOT_BOTTOM - PLOT_TOP);
  const focusable = bars.length <= 31;
  const labelEvery = Math.max(1, Math.floor((n - 1) / (LABEL_COUNT - 1)));

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="block h-auto w-full touch-manipulation"
      role="group"
      aria-label={goalLabel}
      data-testid="bar-chart"
    >
      {ticks.map((t) => (
        <g key={t}>
          <line x1={0} x2={W} y1={y(t)} y2={y(t)} className="stroke-separator" strokeWidth={0.5} />
          <text x={W} y={y(t) - 2} textAnchor="end" className="fill-label-3 text-[8px] tabular-nums">{formatNumber(t)}</text>
        </g>
      ))}
      <line x1={0} x2={W} y1={PLOT_BOTTOM} y2={PLOT_BOTTOM} className="stroke-separator" strokeWidth={1} />

      {bars.map((bar, i) => {
        const x = i * step + (step - barW) / 2;
        const state = bar.total == null ? 'gap' : bar.overThreshold ? 'over' : 'ok';
        const top = bar.total != null ? y(bar.total) : PLOT_BOTTOM;
        return (
          <g
            key={bar.date}
            data-testid={`bar-${bar.date}`}
            data-state={state}
            data-today={bar.isToday || undefined}
            role={focusable ? 'button' : undefined}
            tabIndex={focusable ? 0 : undefined}
            aria-label={focusable ? barLabel(bar) : undefined}
            aria-hidden={focusable ? undefined : true}
            className="cursor-pointer outline-none [&:focus-visible>rect:first-child]:fill-fill-3"
            onClick={() => onSelect(bar.date)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(bar.date); }
            }}
          >
            {/* The whole column is the target, whatever the bar's height. */}
            <rect x={i * step} y={0} width={step} height={PLOT_BOTTOM} className="fill-transparent" />
            {bar.total != null && (
              <rect
                x={x}
                y={top}
                width={barW}
                height={Math.max(PLOT_BOTTOM - top, 1.5)}
                rx={Math.min(barW / 2, 3)}
                className={cn(bar.overThreshold ? 'fill-red' : 'fill-tint', bar.isToday && 'opacity-45')}
              />
            )}
          </g>
        );
      })}

      {goal != null && goal > 0 && (
        <line
          x1={0}
          x2={W}
          y1={y(goal)}
          y2={y(goal)}
          strokeDasharray="4 3"
          strokeWidth={1}
          className="pointer-events-none stroke-label-2"
          data-testid="bar-goal-line"
        />
      )}

      {bars.map((bar, i) =>
        i % labelEvery === 0 || i === n - 1 ? (
          <text
            key={`l-${bar.date}`}
            x={Math.min(Math.max(i * step + step / 2, 14), W - 14)}
            y={H - 6}
            textAnchor="middle"
            className="pointer-events-none fill-label-3 text-[8px]"
          >
            {formatDate(bar.date, undefined, { month: 'short', day: 'numeric' })}
          </text>
        ) : null,
      )}
    </svg>
  );
}
