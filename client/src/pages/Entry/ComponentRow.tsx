import { useState } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useCoarsePointer } from '@/hooks/useCoarsePointer';
import type { EntryComponent } from '@/types';
import { formatAmount, parseGrams, portionNutrients } from '@/lib/components';
import { formatNumber } from '@/lib/format';
import { Badge } from '@/components/ui/Badge';
import { SwipeToDelete } from '@/components/ui/SwipeToDelete';
import { cn } from '@/lib/utils';

/**
 * One ingredient of an entry: name and kcal, its grams (an inline field when
 * the entry is yours), and its share of the meal. Swipe left removes it — the
 * caller confirms.
 */
export default function ComponentRow({ component, share, canEdit, busy, onChangeGrams, onRemove }: {
  component: EntryComponent;
  /** This component's share of the meal's calories, 0..1. */
  share: number;
  canEdit: boolean;
  busy: boolean;
  onChangeGrams: (grams: number) => Promise<void>;
  onRemove: () => void;
}) {
  const { t } = useTranslation('dashboard');
  const coarse = useCoarsePointer();
  const [draft, setDraft] = useState<string | null>(null);
  const portion = portionNutrients(component);
  const percent = Math.round(share * 100);

  const commit = async () => {
    const text = draft;
    setDraft(null);
    if (text == null) return;
    const grams = parseGrams(text);
    if (grams == null || grams === component.grams) return;
    await onChangeGrams(grams);
  };

  return (
    <SwipeToDelete enabled={canEdit && !busy} onDelete={onRemove} label={t('meal.components.remove', { name: component.name })}>
      <div data-testid="meal-component" className="flex min-h-[60px] items-center gap-3 bg-cell px-4 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-body" title={component.name}>{component.name}</p>
          <p className="flex flex-wrap items-center gap-x-2 text-footnote tabular-nums text-label-2">
            <span>{t('meal.components.per100g', { kcal: formatNumber(Math.round(component.calories_per_100g)) })}</span>
            {component.food_id == null && <Badge tone="gray" className="uppercase tracking-wider">{t('meal.components.adHoc')}</Badge>}
            <span title={t('meal.components.share', { percent })}>{percent}%</span>
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-body font-semibold tabular-nums" data-testid="meal-component-kcal">{formatAmount(portion.kcal)} kcal</span>
          {canEdit ? (
            <label className="flex items-center gap-1">
              <span className="sr-only">{t('meal.components.gramsLabel', { name: component.name })}</span>
              <input
                className={cn('h-8 w-20 rounded-[10px] bg-fill-3 px-2 text-right text-subheadline tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-tint')}
                inputMode="decimal"
                disabled={busy}
                value={draft ?? String(component.grams)}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={() => void commit()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                  if (e.key === 'Escape') { setDraft(null); e.currentTarget.blur(); }
                }}
                data-testid="meal-component-grams-input"
              />
              <span className="text-footnote text-label-2">g</span>
            </label>
          ) : (
            <span className="text-subheadline tabular-nums text-label-2" data-testid="meal-component-grams">{formatAmount(component.grams)} g</span>
          )}
        </div>
        {/* Touch swipes a row away; a mouse has no swipe, so it gets the button. */}
        {canEdit && !coarse && (
          <button
            type="button"
            aria-label={t('meal.components.remove', { name: component.name })}
            title={t('meal.components.removeTitle')}
            disabled={busy}
            onClick={onRemove}
            data-testid="meal-component-remove"
            className="press-fade grid size-8 shrink-0 place-items-center rounded-full bg-fill-3 text-label-2 disabled:opacity-40"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        )}
      </div>
    </SwipeToDelete>
  );
}
