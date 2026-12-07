import { cn } from '@/lib/utils';

export interface SegmentedOption {
  value: string;
  label: string;
}

/**
 * A row of mutually exclusive options, all visible at once, with a thumb that
 * slides to the selected one (iOS UISegmentedControl).
 *
 * Used where a <select> was hiding a binary choice (Limit vs Target, kg vs lb)
 * behind a tap — the options are short and few, so showing them beats making
 * someone open a picker to discover what the alternative even is.
 *
 * Implemented as a radiogroup rather than a listbox: arrow keys move between
 * options and only the checked one is a tab stop, which is what the WAI-ARIA
 * radio pattern specifies and what a native radio group already does.
 */
export function SegmentedControl({
  value,
  onChange,
  options,
  name,
  disabled,
  className,
  'aria-label': ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  options: SegmentedOption[];
  name?: string;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const move = (dir: 1 | -1) => {
    const next = options[(index + dir + options.length) % options.length];
    if (next) onChange(next.value);
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      data-testid={name ? `segmented-${name}` : undefined}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      className={cn(
        'relative inline-grid items-stretch rounded-[9px] bg-fill-3 p-0.5',
        disabled && 'pointer-events-none opacity-50',
        className,
      )}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(1); }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      }}
    >
      <span
        aria-hidden="true"
        className="absolute bottom-0.5 left-0.5 top-0.5 rounded-[7px] bg-elevated-cell shadow-thumb transition-transform duration-200 ease-out"
        style={{ width: `calc((100% - 4px) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative z-10 min-h-8 truncate rounded-[7px] px-3 text-subheadline text-label transition-[font-weight]',
              active ? 'font-semibold' : 'font-medium',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export default SegmentedControl;
