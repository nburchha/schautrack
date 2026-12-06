import { useState, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import type { PlanMetrics } from '@/types';
import { updateMetrics, clearMetrics } from '@/api/plan';
import { useToastStore } from '@/stores/toastStore';
import { useAutosave } from '@/hooks/useAutosave';
import { ButtonRow, ListSection, TextFieldRow } from '@/components/ui/List';
import { SelectRow } from '@/components/ui/SelectRow';

/** Radix Select disallows an item with value="" — map this sentinel back to ''. */
const NONE = '__none__';

const ACTIVITY_LEVELS: { value: string; labelKey: string }[] = [
  { value: 'sedentary', labelKey: 'sedentary' },
  { value: 'light', labelKey: 'light' },
  { value: 'moderate', labelKey: 'moderate' },
  { value: 'active', labelKey: 'active' },
  { value: 'very_active', labelKey: 'veryActive' },
];

/**
 * Height, birth year, sex and activity level: what the planner needs to turn a
 * goal into a calorie budget. Autosaves; fields are independent, so any value
 * is stored on its own and the others stay untouched.
 */
export default function MetricsForm({ metrics }: { metrics: PlanMetrics }) {
  const { t } = useTranslation('dashboard');
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const [height, setHeight] = useState(metrics.heightCm != null ? String(metrics.heightCm) : '');
  const [birthYear, setBirthYear] = useState(metrics.birthYear != null ? String(metrics.birthYear) : '');
  const [sex, setSex] = useState(metrics.sex || '');
  const [activityLevel, setActivityLevel] = useState(metrics.activityLevel || '');
  const [clearing, setClearing] = useState(false);

  const data = useMemo(() => ({ height, birthYear, sex, activityLevel }), [height, birthYear, sex, activityLevel]);

  const saveFn = useCallback(async (d: typeof data) => {
    await updateMetrics({
      height_cm: d.height ? Number(d.height) : null,
      birth_year: d.birthYear ? Number(d.birthYear) : null,
      sex: (d.sex || null) as 'male' | 'female' | 'other' | null,
      activity_level: d.activityLevel || null,
    });
    queryClient.invalidateQueries({ queryKey: ['plan'] });
  }, [queryClient]);

  useAutosave(data, saveFn, { delay: 1000 });

  // Consent-withdrawal path: saves preserve omitted fields, so this dedicated
  // action is the only way to actually erase body metrics short of account
  // deletion (promised in the privacy policy — keep it working).
  const handleClear = async () => {
    setClearing(true);
    try {
      await clearMetrics();
      setHeight('');
      setBirthYear('');
      setSex('');
      setActivityLevel('');
      queryClient.invalidateQueries({ queryKey: ['plan'] });
      addToast('success', t('plan.metricsForm.toastCleared'));
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : t('plan.metricsForm.toastClearFailed'));
    }
    setClearing(false);
  };

  const nothingStored = metrics.heightCm == null && metrics.birthYear == null && metrics.sex == null && metrics.activityLevel == null;

  return (
    <ListSection header={t('plan.metricsForm.title')} footer={t('plan.metricsForm.consentNotice')} data-testid="metrics-form">
      <TextFieldRow label={t('plan.metricsForm.heightLabel')} type="number" inputMode="decimal" min="0" max="300" value={height} onChange={(e) => setHeight(e.target.value)} placeholder={t('plan.metricsForm.heightPlaceholder')} />
      <TextFieldRow label={t('plan.metricsForm.birthYearLabel')} type="number" inputMode="numeric" min="1900" max={new Date().getFullYear() - 10} value={birthYear} onChange={(e) => setBirthYear(e.target.value)} placeholder={t('plan.metricsForm.birthYearPlaceholder')} />
      <SelectRow
        label={t('plan.metricsForm.sexLabel')}
        testId="metrics-sex"
        value={sex || NONE}
        onValueChange={(v) => setSex(v === NONE ? '' : v)}
        options={[
          { value: NONE, label: t('plan.metricsForm.selectPlaceholder') },
          { value: 'male', label: t('plan.metricsForm.sexMale') },
          { value: 'female', label: t('plan.metricsForm.sexFemale') },
          { value: 'other', label: t('plan.metricsForm.sexOther') },
        ]}
      />
      <SelectRow
        label={t('plan.metricsForm.activityLevelLabel')}
        testId="metrics-activity"
        value={activityLevel || NONE}
        onValueChange={(v) => setActivityLevel(v === NONE ? '' : v)}
        options={[
          { value: NONE, label: t('plan.metricsForm.selectPlaceholder') },
          ...ACTIVITY_LEVELS.map(({ value, labelKey }) => ({ value, label: t(`plan.metricsForm.activity.${labelKey}`) })),
        ]}
      />
      {/* Clear stays: it is the consent-withdrawal path, not a save. */}
      <ButtonRow title={t('plan.metricsForm.clearButton')} onClick={() => void handleClear()} loading={clearing} disabled={nothingStored} data-testid="metrics-clear" />
    </ListSection>
  );
}
