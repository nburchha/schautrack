import * as React from 'react';
import { cn } from '@/lib/utils';

export interface TextFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Visible label above the field, tied to it with htmlFor. */
  label?: string;
  error?: string;
}

/**
 * A text field on its own (forms outside a list). `id`, `inputMode` and every
 * other input attribute pass straight through to the <input>: callers and the
 * e2e suite address fields by id and label, and inputMode="tel" on the calorie
 * field is what brings up the numeric keypad.
 */
export const TextField = React.forwardRef<HTMLInputElement, TextFieldProps>(
  ({ className, label, error, id, type, ...props }, ref) => {
    const autoId = React.useId();
    // Derived from the label ("Confirm Password" -> #confirm-password): the id
    // is a contract with the e2e suite and with password-manager heuristics.
    // A label that slugs to nothing (non-Latin) falls back to a generated id.
    const slug = label?.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}_-]/gu, '');
    const inputId = id ?? (label ? slug || `tf-${autoId}` : undefined);
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="px-1 text-footnote text-label-2">
            {label}
          </label>
        )}
        <input
          ref={ref}
          type={type}
          id={inputId}
          aria-invalid={error ? true : undefined}
          className={cn(
            'h-11 w-full rounded-[12px] bg-cell px-4 text-body text-label placeholder:text-label-3',
            'border border-separator-opaque focus-visible:border-tint focus-visible:outline-none',
            'disabled:opacity-50',
            error && 'border-red',
            className,
          )}
          {...props}
        />
        {error && <p className="px-1 text-footnote text-red">{error}</p>}
      </div>
    );
  },
);
TextField.displayName = 'TextField';

export default TextField;
