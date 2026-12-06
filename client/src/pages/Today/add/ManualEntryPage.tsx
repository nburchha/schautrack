import { useState } from 'react';
import { Bookmark } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { createEntry } from '@/api/entries';
import { createSavedFood } from '@/api/savedFoods';
import { computeCaloriesFromMacros, MACRO_LABELS, type MacroKey } from '@/lib/macros';
import { parseAmount } from '@/lib/mathParser';
import { toEatenAt } from '@/lib/eatenAt';
import { useAuth } from '@/hooks/useAuth';
import { useToastStore } from '@/stores/toastStore';
import { Button } from '@/components/ui/Button';
import { ListSection, TextFieldRow } from '@/components/ui/List';
import { QuantityStepper } from '@/components/ui/QuantityStepper';
import type { When } from './WhenPage';

export interface ManualPrefill {
  name?: string;
  calories?: number;
  macros?: Record<string, number>;
}

/**
 * A Direkteintrag: you type the total (calories and macros), there are no
 * components. Reached from "Enter manually" and, prefilled, from the photo
 * estimate. The calorie field keeps `inputMode="tel"` for the numeric keypad.
 */
export default function ManualEntryPage({ when, enabledMacros, caloriesEnabled, autoCalcCalories, prefill, onDone }: {
  when: When;
  enabledMacros: readonly string[];
  caloriesEnabled: boolean;
  autoCalcCalories: boolean;
  prefill?: ManualPrefill;
  onDone: () => void;
}) {
  const { t } = useTranslation('dashboard');
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const { user } = useAuth();
  const [name, setName] = useState(prefill?.name ?? '');
  const [amount, setAmount] = useState(prefill?.calories ? String(prefill.calories) : '');
  const [macros, setMacros] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(prefill?.macros ?? {})) if (enabledMacros.includes(k) && v) out[k] = String(v);
    return out;
  });
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(false);
  const [savingFood, setSavingFood] = useState(false);

  const int = (v: string | undefined) => {
    const n = parseInt(v ?? '', 10);
    return Number.isFinite(n) ? n : 0;
  };
  const computedCalories = autoCalcCalories ? computeCaloriesFromMacros(int(macros.protein), int(macros.carbs), int(macros.fat)) : null;
  const hasInput = !!(amount || computedCalories || Object.values(macros).some(Boolean));
  const canSaveAsFood = !!(name.trim() && hasInput);

  const submit = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    if (!hasInput) return;
    setLoading(true);
    const qty = Math.max(1, Math.trunc(quantity));
    const data: Parameters<typeof createEntry>[0] = { entry_date: when.date };
    if (when.time) data.eaten_at = toEatenAt(when.date, when.time, user?.timezone);
    if (name.trim()) data.entry_name = name.trim();
    if (amount && !autoCalcCalories) {
      const parsed = parseAmount(amount, { maxAbs: 100000 });
      if (!parsed.ok) {
        addToast('error', t('entries.toastInvalidCalorieAmount'));
        setLoading(false);
        return;
      }
      data.amount = parsed.value * qty;
    }
    for (const key of enabledMacros) {
      if (!macros[key]) continue;
      const parsed = Number(macros[key]);
      if (!Number.isFinite(parsed)) {
        addToast('error', t('entries.toastInvalidMacroValue', { macro: key }));
        setLoading(false);
        return;
      }
      (data as Record<string, unknown>)[`${key}_g`] = parsed * qty;
    }
    try {
      await createEntry(data);
      for (const k of ['dashboard', 'day-entries', 'overview']) void queryClient.invalidateQueries({ queryKey: [k] });
      addToast('success', t('entries.toastTracked'));
      onDone();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : t('entries.toastTrackFailed'));
    }
    setLoading(false);
  };

  const saveAsFavorite = async () => {
    if (!canSaveAsFood || savingFood) return;
    setSavingFood(true);
    try {
      const payload: Parameters<typeof createSavedFood>[0] = { name: name.trim() };
      if (amount && !autoCalcCalories) {
        const parsed = parseAmount(amount, { maxAbs: 100000 });
        if (parsed.ok) payload.amount = parsed.value;
      } else if (computedCalories) {
        payload.amount = computedCalories;
      }
      for (const key of enabledMacros) {
        const n = Number(macros[key]);
        if (macros[key] && Number.isFinite(n)) (payload as Record<string, unknown>)[`${key}_g`] = n;
      }
      await createSavedFood(payload);
      void queryClient.invalidateQueries({ queryKey: ['savedFoods'] });
      addToast('success', t('entries.toastSavedFood', { name: name.trim() }));
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : t('entries.toastSaveFoodFailed'));
    }
    setSavingFood(false);
  };

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-5 pt-2" data-testid="manual-entry">
      <ListSection>
        <TextFieldRow
          aria-label={t('entries.foodNameAriaLabel')}
          placeholder={t('entries.foodNamePlaceholder')}
          value={name}
          maxLength={120}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => setName((n) => n.trim())}
        />
        {caloriesEnabled && (
          <TextFieldRow
            id="entry-calories"
            label={t('entries.caloriesLabel')}
            inputMode="tel"
            placeholder="0"
            value={autoCalcCalories ? String(computedCalories ?? '') : amount}
            readOnly={autoCalcCalories}
            onChange={(e) => setAmount(e.target.value)}
            trailing={<span className="text-body text-label-2">kcal</span>}
          />
        )}
        {enabledMacros.map((key) => (
          <TextFieldRow
            key={key}
            id={`entry-macro-${key}`}
            label={MACRO_LABELS[key as MacroKey]?.label || key}
            inputMode="numeric"
            placeholder="0"
            value={macros[key] ?? ''}
            onChange={(e) => setMacros((prev) => ({ ...prev, [key]: e.target.value }))}
            trailing={<span className="text-body text-label-2">g</span>}
          />
        ))}
        <div className="flex min-h-11 items-center justify-between gap-3 px-4 py-1.5">
          <span className="text-body">{t('entries.qtyLabel')}</span>
          <QuantityStepper value={quantity} onChange={setQuantity} />
        </div>
      </ListSection>
      {quantity > 1 && enabledMacros.some((k) => macros[k]) && (
        <p className="-mt-3 px-1 text-footnote tabular-nums text-label-2">{t('entries.qtyMacrosPreview', { count: quantity })}</p>
      )}
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="gray"
          size="icon"
          onClick={() => void saveAsFavorite()}
          disabled={!canSaveAsFood || savingFood}
          loading={savingFood}
          aria-label={t('entries.saveAsQuickAddLabel')}
          title={canSaveAsFood ? t('entries.saveAsTemplateTitle') : t('entries.addNameAndValuesFirstTitle')}
        >
          <Bookmark aria-hidden="true" className="size-5" />
        </Button>
        <Button type="submit" className="flex-1" size="lg" loading={loading} disabled={!hasInput} data-testid="manual-log">
          {t('add.log')}
        </Button>
      </div>
    </form>
  );
}
