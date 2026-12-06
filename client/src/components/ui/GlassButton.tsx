import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '@/lib/utils';

/**
 * A 44pt round chrome button (close, calendar, ellipsis). It carries the glass
 * material, so it lives in navigation chrome only — never inside a row or card.
 * Icon-only, hence the required accessible name.
 */
export const GlassButton = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { 'aria-label': string; asChild?: boolean }
>(({ className, asChild = false, type, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      ref={ref}
      type={asChild ? undefined : (type ?? 'button')}
      className={cn(
        'material-chrome press-fade grid size-11 shrink-0 place-items-center rounded-full text-label disabled:pointer-events-none disabled:opacity-40',
        className,
      )}
      {...props}
    />
  );
});
GlassButton.displayName = 'GlassButton';

export default GlassButton;
