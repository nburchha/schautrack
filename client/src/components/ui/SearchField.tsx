import * as React from 'react';
import { Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

/**
 * iOS search field: a rounded fill with a magnifier, a clear button once there
 * is text, and an optional trailing action (the barcode button on Add food).
 */
export const SearchField = React.forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'type'> & {
    value: string;
    onValueChange: (value: string) => void;
    trailing?: React.ReactNode;
    wrapperClassName?: string;
  }
>(({ value, onValueChange, trailing, className, wrapperClassName, ...props }, ref) => {
  const { t } = useTranslation('common');
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  return (
    <div className={cn('flex items-center gap-2', wrapperClassName)}>
      <div className="relative flex h-11 min-w-0 flex-1 items-center rounded-full bg-fill-3 text-label-2">
        <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 size-[18px]" strokeWidth={2} />
        <input
          ref={(el) => {
            inputRef.current = el;
            if (typeof ref === 'function') ref(el);
            else if (ref) ref.current = el;
          }}
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          className={cn(
            'h-full w-full rounded-full bg-transparent pl-10 pr-10 text-body text-label placeholder:text-label-2 focus-visible:outline-none',
            className,
          )}
          {...props}
        />
        {value && (
          <button
            type="button"
            aria-label={t('search.clear')}
            onClick={() => {
              onValueChange('');
              inputRef.current?.focus();
            }}
            className="absolute right-2 grid size-7 place-items-center rounded-full text-label-2 press-fade"
          >
            <X aria-hidden="true" className="size-4" strokeWidth={2.5} />
          </button>
        )}
      </div>
      {trailing}
    </div>
  );
});
SearchField.displayName = 'SearchField';

export default SearchField;
