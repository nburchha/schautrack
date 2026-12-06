import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

/** Placeholder block. Pulse is neutralised by the global prefers-reduced-motion rule. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded-xl bg-white/[0.06]', className)} />;
}

/**
 * Full-page loading state shaped like the content that follows (a hero card and
 * a few rows), so the screen settles into place instead of jumping from a lone
 * spinner. Announced once to assistive tech through the live region.
 */
export function PageSkeleton({ rows = 3 }: { rows?: number }) {
  const { t } = useTranslation('common');
  return (
    <div role="status" aria-busy="true" data-testid="page-skeleton" className="flex flex-col gap-3 py-2">
      <span className="sr-only">{t('app.loading')}</span>
      <Skeleton className="h-10 w-40 self-center rounded-full" />
      <Skeleton className="h-44 w-full" />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full" />
      ))}
    </div>
  );
}
