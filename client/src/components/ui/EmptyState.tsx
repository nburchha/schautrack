import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** ContentUnavailableView: a glyph, a title, one line of explanation, an optional action. */
export function EmptyState({ icon: Icon, title, description, action, className, role, ...rest }: {
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  role?: 'alert' | 'status';
  'data-testid'?: string;
}) {
  return (
    <div
      role={role}
      className={cn('flex flex-col items-center gap-2 px-6 py-10 text-center', className)}
      {...rest}
    >
      {Icon && <Icon aria-hidden="true" className="mb-1 size-11 text-label-3" strokeWidth={1.5} />}
      <h2 className="text-title3 text-label">{title}</h2>
      {description && <p className="max-w-sm text-subheadline text-label-2">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export default EmptyState;
