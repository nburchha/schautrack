import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Tone = 'tint' | 'red' | 'gray';

/** A small count or status pill. `dot` renders just the 8px dot (tab bar, rows). */
export function Badge({ children, tone = 'red', dot, className, ...rest }: {
  children?: ReactNode;
  tone?: Tone;
  dot?: boolean;
  className?: string;
  'data-testid'?: string;
  'aria-hidden'?: boolean;
}) {
  const color = tone === 'tint' ? 'bg-tint text-on-tint' : tone === 'gray' ? 'bg-fill text-label-2' : 'bg-red text-on-red';
  if (dot) return <span className={cn('inline-block size-2 rounded-full', color, className)} {...rest} />;
  return (
    <span
      className={cn('inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-caption1 font-semibold tabular-nums', color, className)}
      {...rest}
    >
      {children}
    </span>
  );
}

export default Badge;
