import { useTranslation } from 'react-i18next';
import type { EntryComponent, EntryDetail } from '@/types';
import { MACRO_KEYS, MACRO_LABELS, type MacroKey } from '@/lib/macros';
import { energySplit, entryMacroTotals, formatAmount, isIncomplete, sumMacros } from '@/lib/components';
import { formatNumber } from '@/lib/format';
import { ActivityRing } from '@/components/ui/Ring';
import { cn } from '@/lib/utils';

const BAR_COLOR: Record<string, string> = {
  protein: 'bg-protein',
  carbs: 'bg-carbs',
  fat: 'bg-fat',
};

const TEXT_COLOR: Record<string, string> = {
  protein: 'text-protein',
  carbs: 'text-carbs',
  fat: 'text-fat',
  fiber: 'text-fiber',
  sugar: 'text-sugar',
};

/**
 * The meal in one card: calories in a full ring, how the energy splits across
 * protein, carbs and fat, and every macro including fiber and sugar. Fiber stays
 * out of the energy split on purpose (its energy is not 4 kcal/g and part of it
 * already sits inside the carbohydrate figure) but gets a tile of its own.
 */
export default function EntrySummary({ entry, caloriesEnabled }: { entry: EntryDetail; caloriesEnabled: boolean }) {
  const { t } = useTranslation('dashboard');
  const totals = entryMacroTotals(entry.macros);
  const sums = sumMacros(entry.components);
  const split = energySplit(totals);
  const anyIncomplete = MACRO_KEYS.some((k) => isIncomplete(sums[k]));

  return (
    <section className="flex flex-col gap-5 rounded-cell bg-cell p-5" aria-label={t('meal.summary.title')} data-testid="entry-summary">
      <div className="flex items-center gap-5">
        {caloriesEnabled && (
          <ActivityRing value={entry.calories} goal={entry.calories > 0 ? entry.calories : null} color="var(--tint)" size={104}>
            <span className="text-title2 font-bold tabular-nums" data-testid="entry-kcal">{formatNumber(Math.round(entry.calories))}</span>
            <span className="text-caption1 uppercase text-label-2">kcal</span>
          </ActivityRing>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="text-caption1 font-semibold uppercase tracking-wide text-label-2">{t('meal.summary.energySplit')}</p>
          {split ? (
            <>
              <div
                className="flex h-2.5 overflow-hidden rounded-full bg-fill-3"
                role="img"
                aria-label={(['protein', 'carbs', 'fat'] as const).map((k) => `${MACRO_LABELS[k].label} ${formatNumber(Math.round(split[k] * 100))}%`).join(', ')}
              >
                {(['protein', 'carbs', 'fat'] as const).map((k) => (
                  <div key={k} className={cn('h-full', BAR_COLOR[k])} style={{ width: `${split[k] * 100}%` }} />
                ))}
              </div>
              <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-footnote tabular-nums">
                {(['protein', 'carbs', 'fat'] as const).map((k) => (
                  <li key={k} className="inline-flex items-center gap-1.5">
                    <span className={cn('size-2 rounded-full', BAR_COLOR[k])} aria-hidden="true" />
                    <span className="text-label-2">{MACRO_LABELS[k].label}</span>
                    <span className="font-semibold">{formatNumber(Math.round(split[k] * 100))}%</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-subheadline text-label-2">{t('meal.summary.noEnergySplit')}</p>
          )}
        </div>
      </div>

      <dl className="m-0 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {MACRO_KEYS.map((key) => (
          <MacroTile key={key} macroKey={key} value={totals[key]} known={sums[key].known} total={sums[key].total} incomplete={isIncomplete(sums[key])} components={entry.components} />
        ))}
      </dl>
      {anyIncomplete && entry.components.length > 0 && (
        <p className="m-0 text-footnote text-label-2">
          <span className="font-bold text-orange">≥</span> {t('meal.summary.incompleteNote')}
        </p>
      )}
    </section>
  );
}

function MacroTile({ macroKey, value, known, total, incomplete, components }: {
  macroKey: MacroKey;
  value: number | null;
  known: number;
  total: number;
  incomplete: boolean;
  components: EntryComponent[];
}) {
  const { t } = useTranslation('dashboard');
  // A direct entry has no components to ask, so it is never "incomplete".
  const hint = incomplete && components.length > 0 ? t('meal.summary.incomplete', { known, total }) : undefined;
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-[14px] bg-fill-3 px-3 py-2.5 last:col-span-2 sm:last:col-span-1" title={hint} data-testid={`meal-total-${macroKey}`}>
      <dt className={cn('truncate text-caption1 font-semibold uppercase tracking-wide', TEXT_COLOR[macroKey])}>{MACRO_LABELS[macroKey].label}</dt>
      <dd className="m-0 flex items-baseline gap-1 tabular-nums">
        <span className="text-headline">{value == null ? '–' : formatAmount(value)}</span>
        {value != null && <span className="text-footnote text-label-3">g</span>}
        {hint && <span className="ml-auto text-footnote font-bold text-orange" aria-label={hint}>≥</span>}
      </dd>
    </div>
  );
}
