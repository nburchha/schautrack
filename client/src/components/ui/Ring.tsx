import { useEffect, type ReactNode } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import type { MacroStatus } from '@/types';
import { ringLaps, ringColor } from '@/lib/ring';
import { cn } from '@/lib/utils';

// No bounce: a spring that overshoots drives the dash offset past a full or an
// empty ring, and the wrapped dash pattern shows up as a sliver at 12 o'clock.
const SWEEP = { type: 'spring', duration: 0.45, bounce: 0 } as const;

/**
 * One round-capped arc. The circle stays mounted at every fraction (0 included),
 * so a value arriving later — a week or day that was still loading — sweeps in
 * like any other change instead of popping in.
 *
 * Geometry is `pathLength=1`: a dash of length 1 pushed back by `1 - fraction`.
 * At 0 that dash ends exactly on the start point, where a round cap still draws
 * a dot, so the arc is hidden outright at (near) zero instead.
 */
function Arc({ fraction, cx, cy, r, color, stroke, reduceMotion, glow }: {
  fraction: number;
  cx: number;
  cy: number;
  r: number;
  color: string;
  stroke: number;
  reduceMotion: boolean | null;
  glow?: boolean;
}) {
  const filled = useMotionValue(0);
  useEffect(() => {
    const target = Math.min(1, Math.max(0, fraction));
    const controls = animate(filled, target, reduceMotion ? { duration: 0 } : SWEEP);
    return () => controls.stop();
  }, [fraction, filled, reduceMotion]);
  const offset = useTransform(filled, (v) => 1 - Math.min(1, Math.max(0, v)));
  const opacity = useTransform(filled, (v) => (v < 0.002 ? 0 : 1));

  return (
    <motion.circle
      data-ring-arc=""
      cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
      pathLength={1}
      strokeDasharray={1}
      style={{ strokeDashoffset: offset, opacity, ...(glow ? { filter: 'drop-shadow(0 0 2px var(--scrim))' } : null) }}
    />
  );
}

/**
 * An Apple-Activity-style ring: a round-capped arc on a faint track. `value`
 * past `goal` keeps going round in a second lap instead of changing color.
 * Pure graphics (aria-hidden); the caller's text carries the numbers.
 */
export function ActivityRing({ value, goal, color, size = 76, strokeWidth, children, className }: {
  value: number;
  goal: number | null;
  /** A CSS color or token var, e.g. `var(--tint)`. */
  color: string;
  size?: number;
  strokeWidth?: number;
  children?: ReactNode;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const stroke = strokeWidth ?? Math.max(4, Math.round(size * 0.12));
  const r = (size - stroke) / 2;
  const c = size / 2;
  const { base, lap } = ringLaps(value, goal);

  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true" style={{ overflow: 'visible' }}>
        <circle cx={c} cy={c} r={r} fill="none" stroke={color} strokeOpacity={0.18} strokeWidth={stroke} />
        <Arc fraction={base} cx={c} cy={c} r={r} color={color} stroke={stroke} reduceMotion={reduceMotion} />
        <Arc fraction={lap} cx={c} cy={c} r={r} color={color} stroke={stroke} reduceMotion={reduceMotion} glow />
      </svg>
      {children && <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">{children}</div>}
    </div>
  );
}

// The rework's Today card draws its own labelled rings from ActivityRing; this
// is the labelled variant the not-yet-rebuilt dashboard panel still uses.
export function Ring({ value, goal, unit, label, macroKey, status, size = 76 }: {
  value: number;
  goal: number | null;
  unit: string;
  label: string;
  macroKey: string;
  status: MacroStatus;
  size?: number;
  delay?: number;
}) {
  const hasGoal = goal != null && goal > 0;
  const color = ringColor(status.statusClass, macroKey);
  const large = size >= 90;
  return (
    <div
      className="flex flex-col items-center"
      role="img"
      aria-label={`${label}: ${value}${hasGoal ? ` / ${goal}` : ''} ${unit}`}
      title={status.statusText || undefined}
    >
      <ActivityRing value={value} goal={goal} color={color} size={size}>
        <span className={cn('font-semibold tabular-nums', large ? 'text-title3' : 'text-subheadline')}>{value}</span>
        {hasGoal && (
          <span className={cn('mt-0.5 tabular-nums text-label-2', large ? 'text-caption1' : 'text-caption2')}>
            /{goal}{unit !== 'kcal' ? unit : ''}
          </span>
        )}
      </ActivityRing>
      <span className={cn('mt-1.5 text-caption1 font-semibold text-label-2')}>{label}</span>
    </div>
  );
}
