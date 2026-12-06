import { cn } from '@/lib/utils';
import { haptic } from '@/lib/haptics';

/**
 * The iOS switch: a 51×31 track with a 27pt thumb. A real `role="switch"` button,
 * so assistive tech and Playwright (`getByRole('switch')`) see what a native one
 * would expose. The caller supplies the accessible name (aria-label or
 * aria-labelledby) — the visible label lives in the row around it.
 */
export function Switch({ checked, onCheckedChange, disabled, className, ...aria }: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  'data-testid'?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => {
        haptic('select');
        onCheckedChange(!checked);
      }}
      className={cn(
        'relative inline-block h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200 disabled:opacity-40',
        checked ? 'bg-tint' : 'bg-fill',
        className,
      )}
      {...aria}
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute left-0.5 top-0.5 size-[27px] rounded-full bg-white shadow-thumb transition-transform duration-200 ease-out',
          checked && 'translate-x-5',
        )}
      />
    </button>
  );
}

export default Switch;
