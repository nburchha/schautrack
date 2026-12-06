import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Sheet } from '@/components/ui/Sheet';
import { Button } from '@/components/ui/Button';
import { ListSection, TextFieldRow } from '@/components/ui/List';
import { upsertWeight, deleteWeight } from '@/api/weight';
import { MAX_BODY_FAT_PCT, parseBodyFatInput } from '@/lib/bodyFat';
import { useToastStore } from '@/stores/toastStore';
import type { WeightEntry } from '@/types';

/**
 * Weigh-in for one day. The weight is the required part; body fat (when the
 * account tracks it) rides along. Saving sends only what changed, so a body-fat
 * edit never re-asserts a cached weight — the server keeps whatever the date has.
 */
export default function WeightSheet({ open, onClose, date, entry, lastEntry, unit, bodyFatEnabled }: {
  open: boolean;
  onClose: () => void;
  date: string;
  entry: WeightEntry | null;
  lastEntry: WeightEntry | null;
  unit: string;
  bodyFatEnabled: boolean;
}) {
  const { t } = useTranslation('dashboard');
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const [weight, setWeight] = useState('');
  const [bodyFat, setBodyFat] = useState('');
  const [busy, setBusy] = useState(false);

  // Pre-fill with today's reading, else the last one (a nudge, not a value: it is only saved when changed).
  const seedWeight = entry ? String(entry.weight) : lastEntry ? String(lastEntry.weight) : '';
  const seedBodyFat = entry?.body_fat != null ? String(entry.body_fat) : '';
  useEffect(() => {
    if (!open) return;
    setWeight(seedWeight);
    setBodyFat(seedBodyFat);
  }, [open, seedWeight, seedBodyFat]);

  const save = async () => {
    const payload: { date: string; weight?: number; body_fat?: number | null } = { date };
    const w = parseFloat(weight.replace(',', '.'));
    if (weight.trim() && weight.trim() !== (entry ? String(entry.weight) : '')) {
      if (!(w > 0)) return;
      payload.weight = w;
    } else if (!entry && weight.trim() && w > 0) {
      payload.weight = w; // an untouched pre-fill from an earlier day is still a confirmed reading when saved
    }
    if (bodyFatEnabled && bodyFat.trim() !== seedBodyFat) {
      const parsed = parseBodyFatInput(bodyFat);
      if (!parsed.ok) {
        addToast('error', t('weight.toastBodyFatInvalid', { max: MAX_BODY_FAT_PCT }));
        return;
      }
      payload.body_fat = parsed.value;
    }
    if (payload.weight === undefined && payload.body_fat === undefined) {
      onClose();
      return;
    }
    setBusy(true);
    try {
      await upsertWeight(payload);
      void queryClient.invalidateQueries({ queryKey: ['weight'] });
      void queryClient.invalidateQueries({ queryKey: ['weights'] });
      addToast('success', t('weight.toastTracked'));
      onClose();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : t('weight.toastSaveFailed'));
    }
    setBusy(false);
  };

  const remove = async () => {
    if (!entry) return;
    setBusy(true);
    try {
      await deleteWeight(entry.id);
      void queryClient.invalidateQueries({ queryKey: ['weight'] });
      void queryClient.invalidateQueries({ queryKey: ['weights'] });
      onClose();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : t('weight.toastDeleteFailed'));
    }
    setBusy(false);
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('weight.sectionTitle')}
      detents={['medium', 'large']}
      data-testid="weight-sheet"
      trailing={<Button size="sm" onClick={() => void save()} loading={busy} data-testid="weight-save">{t('weight.save')}</Button>}
    >
      <div className="flex flex-col gap-6 pt-2">
        <ListSection footer={bodyFatEnabled ? (entry ? t('weight.bodyFatHint') : t('weight.bodyFatNeedsWeight')) : undefined}>
          <TextFieldRow
            label={t('weight.sectionTitle')}
            inputMode="decimal"
            placeholder="0.0"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') void save(); }}
            aria-label={t('weight.weightInUnitAriaLabel', { unit })}
            trailing={<span className="text-body text-label-2">{unit}</span>}
          />
          {bodyFatEnabled && (
            <TextFieldRow
              label={t('weight.bodyFatLabel')}
              inputMode="decimal"
              placeholder={t('weight.bodyFatPlaceholder')}
              value={bodyFat}
              onChange={(e) => setBodyFat(e.target.value)}
              // A body-fat reading belongs to a weight: nothing to attach to until the day has one.
              disabled={!entry && !weight.trim()}
              aria-label={t('weight.bodyFatAriaLabel')}
              trailing={<span className="text-body text-label-2">%</span>}
            />
          )}
        </ListSection>
        {entry && (
          <Button variant="destructiveTinted" onClick={() => void remove()} disabled={busy} aria-label={t('weight.deleteEntryTitle')}>
            {t('weight.deleteButton')}
          </Button>
        )}
      </div>
    </Sheet>
  );
}
