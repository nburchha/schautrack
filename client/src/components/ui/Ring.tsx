import { useEffect, useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { MacroStatus } from '@/types';
import { ringLaps, ringColor } from '@/lib/ring';
import { snappy } from '@/styles/motion';
import { cn } from '@/lib/utils';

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
  const circumference = 2 * Math.PI * r;
  const { base, lap } = ringLaps(value, goal);

  // Sweep in on mount; later changes animate from where the arc is.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const arc = (fraction: number) => circumference * (1 - (mounted ? fraction : 0));
  const transition = reduceMotion ? { duration: 0 } : snappy;

  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true" style={{ overflow: 'visible' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeOpacity={0.18} strokeWidth={stroke} />
        {base > 0 && (
          <motion.circle
            cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={circumference}
            initial={false}
            animate={{ strokeDashoffset: arc(base) }}
            transition={transition}
          />
        )}
        {lap > 0 && (
          <motion.circle
            cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={circumference}
            style={{ filter: 'drop-shadow(0 0 2px var(--scrim))' }}
            initial={false}
            animate={{ strokeDashoffset: arc(lap) }}
            transition={transition}
          />
        )}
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
