import * as React from 'react';
import { cn } from '@/lib/utils';

interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  type?: 'success' | 'error' | 'warning';
  message?: string;
}

const Alert = React.forwardRef<HTMLDivElement, AlertProps>(
  ({ className, type = 'error', message, children, ...props }, ref) => (
    <div
      ref={ref}
      role="alert"
      className={cn(
        'relative w-full rounded-[14px] px-4 py-3 text-subheadline',
        {
          'bg-tint-soft text-tint': type === 'success',
          'bg-red/15 text-red': type === 'error',
          'bg-orange/15 text-label': type === 'warning',
        },
        className
      )}
      {...props}
    >
      {message || children}
    </div>
  )
);
Alert.displayName = 'Alert';

export { Alert };
export default Alert;
