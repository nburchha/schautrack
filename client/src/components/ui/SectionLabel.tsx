import { cn } from '@/lib/utils';

// Small section header used by the pages that have not moved to ListSection yet.
export function SectionLabel({ children, right, className }: {
  children: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center justify-between gap-2 pb-2.5', className)}>
      <h3 className="text-footnote uppercase tracking-wide text-label-2">{children}</h3>
      {right}
    </div>
  );
}
