import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Food } from '@/types';
import { DEFAULT_GRAMS, foodPortion, formatAmount, parseGrams, servingGrams } from '@/lib/components';
import { MACRO_LABELS, type MacroKey } from '@/lib/macros';
import { formatNumber } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { GramsInput, InvalidGramsHint } from '@/components/FoodSearch/GramsInput';
import { cn } from '@/lib/utils';

const PRESETS = [50, 100, 150, 200];

/** How much of a picked food: grams with presets, and what that portion comes to. */
export default function GramsPage({ food, enabledMacros, initialGrams, addLabel, onAdd }: {
  food: Food;
  addLabel?: string;
  enabledMacros: readonly string[];
  initialGrams?: number;
  onAdd: (grams: number) => void;
}) {
  const { t } = useTranslation('dashboard');
  const [grams, setGrams] = useState(String(initialGrams ?? DEFAULT_GRAMS));
  const parsed = parseGrams(grams);
  const portion = parsed == null ? null : foodPortion(food, parsed);
  const macros = enabledMacros.filter((k) => k !== 'sugar' || food.macros_per_100g.sugar_g != null);
  const serving = servingGrams((food as Food & { serving_quantity?: number | null }).serving_quantity);
  const presets = serving && !PRESETS.includes(serving) ? [serving, ...PRESETS] : PRESETS;

  return (
    <div className="flex flex-col gap-4 pt-2" data-testid="food-search-selected">
      <div className="min-w-0">
        <h3 className="truncate text-title3" title={food.name}>{food.name}</h3>
        <p className="text-footnote tabular-nums text-label-2">
          {t('foodSearch.per100g', { kcal: formatNumber(Math.round(food.calories_per_100g ?? 0)) })}
        </p>
      </div>

      <div className="flex items-center gap-3">
        <GramsInput value={grams} onChange={setGrams} onEnter={() => parsed != null && onAdd(parsed)} name={food.name} testId="food-search-grams" autoFocus />
        <span className="w-24 text-right text-body font-semibold tabular-nums" data-testid="food-search-kcal">
          {portion == null ? '–' : t('foodSearch.portionKcal', { kcal: formatAmount(portion.kcal) })}
        </span>
      </div>
      <InvalidGramsHint value={grams} />

      <div className="flex flex-wrap gap-2" role="group" aria-label={t('add.presets')}>
        {presets.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGrams(String(g))}
            className={cn('press-fade h-8 rounded-full px-3.5 text-subheadline tabular-nums', parsed === g ? 'bg-tint text-on-tint' : 'bg-fill-3 text-label')}
          >
            {g} g
          </button>
        ))}
      </div>

      {portion && macros.length > 0 && (
        <p className="text-footnote tabular-nums text-label-2" data-testid="food-search-macros">
          {macros.map((k) => {
            const v = portion.macros[k as MacroKey];
            return `${MACRO_LABELS[k as MacroKey]?.short ?? k} ${v == null ? '–' : formatAmount(v)}`;
          }).join(' · ')}
        </p>
      )}

      <Button size="lg" disabled={parsed == null} onClick={() => parsed != null && onAdd(parsed)} data-testid="food-search-add">
        {addLabel ?? t('add.addToBasket')}
      </Button>
    </div>
  );
}
