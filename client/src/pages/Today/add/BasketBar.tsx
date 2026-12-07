import { useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { basketCount, basketKcal, lineKcal, type BasketAction, type BasketState } from '@/lib/basket';
import { formatAmount } from '@/lib/components';
import { formatNumber } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { QuantityStepper } from '@/components/ui/QuantityStepper';
import { parseGrams } from '@/lib/components';
import { cn } from '@/lib/utils';

/**
 * What you have picked so far, pinned to the bottom of the sheet: "3 items ·
 * 540 kcal" and Log. Tap the summary to review the lines, change grams or
 * quantity, or take one out.
 */
export default function BasketBar({ state, dispatch, onLog, logging }: {
  state: BasketState;
  dispatch: (action: BasketAction) => void;
  onLog: () => void;
  logging: boolean;
}) {
  const { t } = useTranslation('dashboard');
  const [open, setOpen] = useState(false);
  const count = basketCount(state);
  if (count === 0) return null;

  return (
    <div className="sticky bottom-0 -mx-1 mt-4 pb-1" data-testid="basket-bar">
      <div className="material-chrome overflow-hidden rounded-[26px]">
        {open && (
          <ul className="m-0 max-h-56 list-none divide-y divide-separator overflow-y-auto p-0" data-testid="basket-lines">
            {state.lines.map((line) => (
              <li key={line.key} data-testid="basket-line" className="flex items-center gap-2 px-4 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-subheadline">{line.name}</span>
                  <span className="block text-footnote tabular-nums text-label-2">{formatAmount(lineKcal(line))} kcal</span>
                </span>
                {line.kind === 'food' ? (
                  <label className="flex items-center gap-1">
                    <span className="sr-only">{t('entries.draftGramsLabel', { name: line.name })}</span>
                    <input
                      key={`${line.key}-${line.grams}`}
                      defaultValue={String(line.grams)}
                      inputMode="decimal"
                      data-testid="basket-grams"
                      onBlur={(e) => {
                        const g = parseGrams(e.target.value);
                        if (g != null) dispatch({ type: 'setGrams', key: line.key, grams: g });
                        else e.target.value = String(line.grams);
                      }}
                      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                      className="h-8 w-16 rounded-[10px] bg-fill-3 px-2 text-right text-subheadline tabular-nums focus-visible:outline-none"
                    />
                    <span className="text-footnote text-label-2">g</span>
                  </label>
                ) : (
                  <QuantityStepper value={line.quantity} onChange={(q) => dispatch({ type: 'setQuantity', key: line.key, quantity: q })} max={20} />
                )}
                <button
                  type="button"
                  aria-label={t('add.removeLine', { name: line.name })}
                  data-testid="basket-remove"
                  onClick={() => dispatch({ type: 'remove', key: line.key })}
                  className="press-fade grid size-8 shrink-0 place-items-center rounded-full text-label-2"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center gap-2 p-2 pl-4">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className={cn('press-fade flex min-w-0 flex-1 items-center gap-1.5 text-left text-subheadline font-semibold tabular-nums')}
            data-testid="basket-summary"
          >
            <span className="truncate">{t('add.basketSummary', { count, kcal: formatNumber(basketKcal(state)) })}</span>
            {open ? <ChevronDown aria-hidden="true" className="size-4 shrink-0" /> : <ChevronUp aria-hidden="true" className="size-4 shrink-0" />}
          </button>
          <Button onClick={onLog} loading={logging} data-testid="basket-log">{t('add.log')}</Button>
        </div>
      </div>
    </div>
  );
}
