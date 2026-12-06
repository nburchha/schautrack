import * as React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';
import { rowClass } from './List';

/**
 * A row that picks one of a few options: the label on the left, the current
 * choice and a Radix Select on the right. Never a native <select> — see the
 * rule in CLAUDE.md. It lives apart from List.tsx on purpose: Radix Select is
 * ~19 kB gzipped, and every list screen would pay for it on first load. `testId` lands on the trigger (`data-value` carries the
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
