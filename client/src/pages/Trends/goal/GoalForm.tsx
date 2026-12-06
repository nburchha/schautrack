import { useState, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import type { WeightGoal, PlanComputed, PlanWarning } from '@/types';
import { upsertGoal } from '@/api/plan';
import { useAutosave } from '@/hooks/useAutosave';
import { ListSection, TextFieldRow, ValueRow } from '@/components/ui/List';
import { SegmentedControl } from '@/components/ui/SegmentedControl';

const bare = (label: string) => label.replace(/[:：]\s*$/, '');

/** Target weight and pace. Autosaves once it has a target and a pace; an incomplete form simply does not save. */
export default function GoalForm({ goal, computed, warnings, weightUnit, metricsComplete }: {
  goal: WeightGoal | null;
  computed: PlanComputed | null;
  warnings: PlanWarning[];
  weightUnit: string;
  metricsComplete: boolean;
}) {
  const { t } = useTranslation('dashboard');
  const queryClient = useQueryClient();
  const [targetWeight, setTargetWeight] = useState(goal ? String(goal.target_weight) : '');
  const [paceMode, setPaceMode] = useState<'rate' | 'date'>(goal?.pace_mode || 'rate');
  const [rate, setRate] = useState(goal?.rate_per_week != null ? String(goal.rate_per_week) : '');
  const [targetDate, setTargetDate] = useState(goal?.target_date || '');

  const complete = Number(targetWeight) > 0 && (paceMode === 'rate' ? !!rate : !!targetDate);
  const data = useMemo(() => ({ targetWeight, paceMode, rate, targetDate }), [targetWeight, paceMode, rate, targetDate]);

  const saveFn = useCallback(async (d: typeof data) => {
    await upsertGoal({
      target_weight: parseFloat(d.targetWeight),
      pace_mode: d.paceMode,
      ...(d.paceMode === 'rate' ? { rate_per_week: parseFloat(d.rate) } : { target_date: d.targetDate }),
    });
    queryClient.invalidateQueries({ queryKey: ['plan'] });
  }, [queryClient]);

  useAutosave(data, saveFn, { delay: 1000, enabled: complete });

  const weeks = computed ? Math.round(computed.etaWeeks) : 0;

  return (
    <div className="flex flex-col gap-4" data-testid="goal-form">
      <ListSection
        header={t('plan.goalForm.title')}
        footer={!metricsComplete ? t('plan.goalForm.completeDetailsHint') : undefined}
      >
        <TextFieldRow
          label={t('plan.goalForm.targetWeightLabel')}
          type="number"
          inputMode="decimal"
          step="0.1"
          min="0"
          value={targetWeight}
          onChange={(e) => setTargetWeight(e.target.value)}
          placeholder="0.0"
          trailing={<span className="text-body text-label-2">{weightUnit}</span>}
        />
        <div className="px-4 py-2.5">
          <SegmentedControl
            name="goal-pace"
            aria-label={t('plan.goalForm.paceLabel')}
            value={paceMode}
            onChange={(v) => setPaceMode(v as 'rate' | 'date')}
            options={[
              { value: 'rate', label: t('plan.goalForm.byRateButton') },
              { value: 'date', label: t('plan.goalForm.byDateButton') },
            ]}
            className="w-full"
          />
        </div>
        {paceMode === 'rate' ? (
          <TextFieldRow
            label={t('plan.goalForm.rateUnitLabel', { unit: weightUnit })}
            type="number"
            inputMode="decimal"
            step="0.05"
            min="0"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            placeholder={t('plan.goalForm.ratePlaceholder')}
          />
        ) : (
          <TextFieldRow label={t('plan.goalForm.targetDateLabel')} type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
        )}
      </ListSection>

      {warnings.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0" data-testid="goal-warnings">
          {warnings.map((w, i) => (
            <li key={`${w.code}-${i}`} className="rounded-cell bg-cell px-4 py-3 text-subheadline text-orange">{w.message}</li>
          ))}
        </ul>
      )}

      {computed && (
        <ListSection>
          <ValueRow title={bare(t('plan.goalForm.budgetLabel'))} value={`${Math.round(computed.budgetKcal)} ${t('plan.kcalPerDayUnit')}`} />
          {computed.etaDate && <ValueRow title={bare(t('plan.goalForm.etaLabel'))} value={computed.etaDate} />}
          <ValueRow title="~" value={`${weeks}${t('plan.goalForm.weeksLabel', { count: weeks })}`} />
        </ListSection>
      )}
    </div>
  );
}
