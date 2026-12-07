import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

interface Props {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  className?: string;
  label?: string;
}

const MIN_DEFAULT = 1;
const MAX_DEFAULT = 99;

export function QuantityStepper({ value, onChange, min = MIN_DEFAULT, max = MAX_DEFAULT, className, label }: Props) {
  const { t } = useTranslation('common');
  const resolvedLabel = label ?? t('quantityStepper.label');
  const clamp = (n: number) => Math.max(min, Math.min(max, Math.trunc(n)));
  const dec = () => onChange(clamp(value - 1));
  const inc = () => onChange(clamp(value + 1));
  const atMin = value <= min;
  const atMax = value >= max;

  return (
    <div
      role="group"
      aria-label={resolvedLabel}
      className={cn(
        'inline-flex h-8 select-none items-stretch overflow-hidden rounded-full bg-fill-3',
        className,
      )}
    >
      <button
        type="button"
        onClick={dec}
        disabled={atMin}
        aria-label={t('quantityStepper.decrease')}
        className="press-fade w-10 bg-transparent text-body text-tint disabled:cursor-not-allowed disabled:opacity-30"
      >
        −
      </button>
      <div className="flex min-w-[2.5rem] items-center justify-center px-1 text-sm font-medium tabular-nums text-foreground">
        {value}×
      </div>
      <button
        type="button"
        onClick={inc}
        disabled={atMax}
        aria-label={t('quantityStepper.increase')}
        className="press-fade w-10 bg-transparent text-body text-tint disabled:cursor-not-allowed disabled:opacity-30"
      >
        +
      </button>
    </div>
  );
}

export default QuantityStepper;
