import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/**
 * iOS button styles. A capsule in one of six treatments:
 *  filled              the one primary action of a screen
 *  tinted              a quieter primary (tint wash, tint label)
 *  gray                a neutral secondary
 *  plain               text only, for links and cancel
 *  destructive         filled red
 *  destructiveTinted   red wash, red label
 * Pressed states are opacity (.55) or brightness (.9), never a scale.
 */
const buttonVariants = cva(
  [
    'inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold',
    'disabled:pointer-events-none disabled:opacity-40',
  ],
  {
    variants: {
      variant: {
        filled: 'bg-tint text-on-tint press-dim',
        tinted: 'bg-tint-soft text-tint press-fade',
        gray: 'bg-fill-3 text-tint press-fade',
        plain: 'bg-transparent text-tint press-fade',
        destructive: 'bg-red text-on-red press-dim',
        destructiveTinted: 'bg-fill-3 text-red press-fade',
      },
      size: {
        sm: 'h-8 px-3.5 text-subheadline',
        md: 'h-11 px-5 text-body',
        lg: 'h-[50px] px-6 text-headline',
        icon: 'size-11 p-0 text-body',
      },
    },
    defaultVariants: { variant: 'filled', size: 'md' },
  },
);

// Names the pre-rework pages still pass; they map onto the iOS treatments and
// go away with the last page that uses them.
const LEGACY_VARIANT = { default: 'filled', outline: 'tinted', ghost: 'plain' } as const;
const LEGACY_SIZE = { default: 'md' } as const;

type NewVariant = NonNullable<VariantProps<typeof buttonVariants>['variant']>;
type NewSize = NonNullable<VariantProps<typeof buttonVariants>['size']>;

interface ButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'color'> {
  variant?: NewVariant | keyof typeof LEGACY_VARIANT;
  size?: NewSize | keyof typeof LEGACY_SIZE;
  asChild?: boolean;
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'filled', size = 'md', asChild = false, loading, children, disabled, type, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    const v = (variant in LEGACY_VARIANT ? LEGACY_VARIANT[variant as keyof typeof LEGACY_VARIANT] : variant) as NewVariant;
    const s = (size in LEGACY_SIZE ? LEGACY_SIZE[size as keyof typeof LEGACY_SIZE] : size) as NewSize;
    return (
      <Comp
        className={cn(buttonVariants({ variant: v, size: s }), className)}
        ref={ref}
        // A <button> inside a form defaults to submit; say so only when asked.
        type={asChild ? undefined : (type ?? 'button')}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading ? (
          <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
        ) : children}
      </Comp>
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
export default Button;
