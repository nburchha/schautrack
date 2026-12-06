import * as React from 'react';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Switch } from './Switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';
import PushLink from '@/components/shell/PushLink';

/**
 * Inset grouped lists, the building block of every settings-like screen.
 *
 *   <InsetGroupedList>            vertical stack of sections with a 32px gap
 *     <ListSection header footer> rounded cell (radius 26) with hairlines
 *       <NavigationRow … />       a real link that pushes a layer
 *       <ToggleRow … />           a switch
 *       …
 *
 * Rows are at least 44px tall (52px with an icon or a subtitle). The hairline
 * between rows is inset 16px, or 60px after an icon square (--sep-inset).
 */

export function InsetGroupedList({ children, className, ...rest }: { children: React.ReactNode; className?: string; 'data-testid'?: string }) {
  return <div className={cn('flex flex-col gap-8', className)} {...rest}>{children}</div>;
}

export function ListSection({ header, footer, children, className, ...rest }: {
  header?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  'data-testid'?: string;
}) {
  const id = React.useId();
  return (
    <section aria-labelledby={header ? `${id}-h` : undefined} className={className} {...rest}>
      {header && (
        <h2 id={`${id}-h`} className="px-4 pb-1.5 text-footnote uppercase tracking-wide text-label-2">
          {header}
        </h2>
      )}
      <div className="list-divided overflow-hidden rounded-cell bg-cell">{children}</div>
      {footer && <p className="px-4 pt-2 text-footnote text-label-2">{footer}</p>}
    </section>
  );
}

type IconColor = 'tint' | 'red' | 'orange' | 'indigo' | 'teal' | 'purple' | 'gray' | 'green';

const ICON_BG: Record<IconColor, string> = {
  tint: 'bg-tint text-on-tint',
  red: 'bg-red text-white',
  orange: 'bg-orange text-white',
  indigo: 'bg-protein text-white',
  teal: 'bg-fiber text-white',
  purple: 'bg-sugar text-white',
  gray: 'bg-gray text-white',
  green: 'bg-green text-white',
};

/** The colored 29×29 rounded square with a white glyph, as in iOS Settings. */
export function IconSquare({ icon: Icon, color = 'tint', className }: {
  icon: LucideIcon;
  color?: IconColor;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn('grid size-[29px] shrink-0 place-items-center rounded-icon', ICON_BG[color], className)}
    >
      <Icon className="size-[17px]" strokeWidth={2} />
    </span>
  );
}

interface RowBase {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: LucideIcon;
  iconColor?: IconColor;
  'data-testid'?: string;
}

function rowClass(hasIcon: boolean, subtitle: boolean, extra?: string) {
  return cn('flex w-full items-center gap-3 px-4 text-left', hasIcon || subtitle ? 'min-h-[52px] py-2' : 'min-h-11 py-2.5', extra);
}

const sepStyle = (hasIcon: boolean): React.CSSProperties | undefined =>
  hasIcon ? ({ '--sep-inset': '60px' } as React.CSSProperties) : undefined;

function RowText({ title, subtitle, tone }: { title: React.ReactNode; subtitle?: React.ReactNode; tone?: string }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className={cn('text-body', tone ?? 'text-label')}>{title}</span>
      {subtitle && <span className="text-footnote text-label-2">{subtitle}</span>}
    </span>
  );
}

/** A row that opens a deeper level. A real <a>, so it can be middle-clicked, long-pressed and announced as a link. */
export function NavigationRow({ to, title, subtitle, icon, iconColor, value, badge, ...rest }: RowBase & {
  to: string;
  value?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <PushLink
      to={to}
      style={sepStyle(!!icon)}
      className={rowClass(!!icon, !!subtitle, 'row-press text-label no-underline')}
      {...rest}
    >
      {icon && <IconSquare icon={icon} color={iconColor} />}
      <RowText title={title} subtitle={subtitle} />
      {value != null && <span className="max-w-[45%] truncate text-body text-label-2">{value}</span>}
      {badge}
      <ChevronRight aria-hidden="true" className="size-[18px] shrink-0 text-label-3" strokeWidth={2.5} />
    </PushLink>
  );
}

/** A label and a value, no interaction. */
export function ValueRow({ title, subtitle, icon, iconColor, value, ...rest }: RowBase & { value?: React.ReactNode }) {
  return (
    <div style={sepStyle(!!icon)} className={rowClass(!!icon, !!subtitle)} {...rest}>
      {icon && <IconSquare icon={icon} color={iconColor} />}
      <RowText title={title} subtitle={subtitle} />
      {value != null && <span className="min-w-0 truncate text-body text-label-2">{value}</span>}
    </div>
  );
}

/** A row with a switch. The row text names the switch for assistive tech. */
export function ToggleRow({ title, subtitle, icon, iconColor, checked, onCheckedChange, disabled, ...rest }: RowBase & {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const id = React.useId();
  return (
    <div style={sepStyle(!!icon)} className={rowClass(!!icon, !!subtitle)}>
      {icon && <IconSquare icon={icon} color={iconColor} />}
      <span id={`${id}-l`} className="flex min-w-0 flex-1 flex-col">
        <span className="text-body text-label">{title}</span>
        {subtitle && <span className="text-footnote text-label-2">{subtitle}</span>}
      </span>
      <Switch checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} aria-labelledby={`${id}-l`} {...rest} />
    </div>
  );
}

/** An action row: tint label, optionally an icon. */
export function ButtonRow({ title, subtitle, icon, iconColor, onClick, disabled, loading, tone = 'tint', ...rest }: RowBase & {
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
  tone?: 'tint' | 'label';
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      style={sepStyle(!!icon)}
      className={rowClass(!!icon, !!subtitle, 'row-press disabled:opacity-40')}
      {...rest}
    >
      {icon && <IconSquare icon={icon} color={iconColor} />}
      <RowText title={title} subtitle={subtitle} tone={tone === 'tint' ? 'text-tint' : 'text-label'} />
      {loading && <span className="size-4 animate-spin rounded-full border-2 border-label-3 border-t-transparent" aria-hidden="true" />}
    </button>
  );
}

/** A destructive action: red label, centered like Sign out in iOS Settings. */
export function DestructiveRow({ title, onClick, disabled, centered = true, ...rest }: {
  title: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  centered?: boolean;
  'data-testid'?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={rowClass(false, false, cn('row-press text-body text-red disabled:opacity-40', centered && 'justify-center text-center'))}
      {...rest}
    >
      {title}
    </button>
  );
}

/**
 * A row with an inline field. With a `label` it reads label-left, value-right
 * (iOS Settings); without one the field fills the row. The <label> wraps the
 * input, so clicking the row focuses it and `getByLabel` finds the field.
 */
export const TextFieldRow = React.forwardRef<HTMLInputElement, Omit<React.InputHTMLAttributes<HTMLInputElement>, 'title'> & {
  label?: string;
  trailing?: React.ReactNode;
}>(({ label, trailing, className, ...props }, ref) => (
  <label className={rowClass(false, false, 'cursor-text')}>
    {label && <span className="w-28 shrink-0 text-body text-label">{label}</span>}
    <input
      ref={ref}
      className={cn(
        'min-w-0 flex-1 bg-transparent text-body text-label placeholder:text-label-3 focus-visible:outline-none',
        label && 'text-right',
        className,
      )}
      {...props}
    />
    {trailing}
  </label>
));
TextFieldRow.displayName = 'TextFieldRow';

/** A text row that saves when it loses focus (or on Enter), and only when its value changed. */
export function CommitFieldRow({ label, value, onSave, disabled, inputMode, type, placeholder, trailing, maxLength, ...rest }: {
  label: string;
  value: string;
  onSave: (next: string) => void | Promise<void>;
  disabled?: boolean;
  inputMode?: 'tel' | 'numeric' | 'decimal' | 'text';
  type?: string;
  placeholder?: string;
  trailing?: React.ReactNode;
  maxLength?: number;
  'data-testid'?: string;
}) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const commit = () => {
    const next = draft;
    setDraft(null);
    if (next != null && next !== value) void onSave(next);
  };
  return (
    <TextFieldRow
      label={label}
      type={type}
      inputMode={inputMode}
      placeholder={placeholder}
      maxLength={maxLength}
      value={draft ?? value}
      disabled={disabled}
      trailing={trailing}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      {...rest}
    />
  );
}

/** A selectable row with a trailing checkmark (language, units, time zone lists). */
export function CheckRow({ title, subtitle, selected, onSelect, ...rest }: RowBase & {
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={rowClass(false, !!subtitle, 'row-press')}
      {...rest}
    >
      <RowText title={title} subtitle={subtitle} />
      {selected && <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0 text-tint" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5l5 5L20 6.5" /></svg>}
    </button>
  );
}

/**
 * A row that picks one of a few options: the label on the left, the current
 * choice and a Radix Select on the right. Never a native <select> — see the
 * rule in CLAUDE.md. `testId` lands on the trigger (`data-value` carries the
 * current value for tests).
 */
export function SelectRow({ label, value, onValueChange, options, testId, disabled }: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: { value: string; label: string }[];
  testId?: string;
  disabled?: boolean;
}) {
  const id = React.useId();
  return (
    <div className={rowClass(false, false)}>
      <span id={`${id}-l`} className="w-28 shrink-0 text-body text-label">{label}</span>
      <div className="min-w-0 flex-1">
        <Select value={value} onValueChange={onValueChange} disabled={disabled}>
          <SelectTrigger aria-labelledby={`${id}-l`} data-testid={testId} className="h-9 justify-end gap-1 bg-transparent px-0 text-label-2 [&>span]:text-right">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
