import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ListSection } from '@/components/ui/List';
import { cn } from '@/lib/utils';
import type { WeightEntry } from '@/types';
import { diffDays } from '@/lib/week';
import { onDemand } from '@/lib/onDemand';

const WeightSheet = onDemand(() => import('./WeightSheet'), /^\/today$/);

/**
 * The day's weigh-in as one row. Your own opens the weight sheet; a linked
 * account's is shown as it was shared, read-only (and absent when nothing was
 * recorded — you cannot add to someone else's day).
 */
export default function BodySection({ date, entry, lastEntry, unit, canEdit, bodyFatEnabled }: {
  date: string;
  entry: WeightEntry | null;
  lastEntry: WeightEntry | null;
  unit: string;
  canEdit: boolean;
  bodyFatEnabled: boolean;
}) {
  const { t } = useTranslation('dashboard');
  const [open, setOpen] = useState(false);
  const shown = entry ?? lastEntry;
  if (!shown && !canEdit) return null;

  const older = !entry && lastEntry ? diffDays(lastEntry.entry_date, date) : 0;
  // On your own row the preference decides; on a linked row the reading rides along with what they shared.
  const showBodyFat = canEdit ? bodyFatEnabled : entry?.body_fat != null;
  const value = shown ? `${shown.weight.toFixed(1)} ${unit}` : t('weight.noneYet');
  const body = (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-body">{t('weight.sectionTitle')}</span>
        {older > 0 && lastEntry && (
          <span className="text-footnote text-label-2">{lastEntry.entry_date} · {t('weight.daysAgo', { count: older })}</span>
        )}
      </span>
      <span data-testid="weight-value" className={cn('text-body tabular-nums', entry ? 'text-label' : 'text-label-2')}>{value}</span>
      {showBodyFat && entry?.body_fat != null && (
        <span data-testid="bodyfat-value" className="text-body tabular-nums text-label-2">{entry.body_fat.toFixed(1)} %</span>
      )}
    </>
  );

  return (
    <ListSection data-testid="body-section">
      {canEdit ? (
        <button type="button" data-testid="weight-row" onClick={() => setOpen(true)} className="row-press flex min-h-11 w-full items-center gap-3 px-4 py-2.5 text-left">
          {body}
          <ChevronRight aria-hidden="true" className="size-[18px] shrink-0 text-label-3" strokeWidth={2.5} />
        </button>
      ) : (
        <div data-testid="weight-row" className="flex min-h-11 w-full items-center gap-3 px-4 py-2.5">{body}</div>
      )}
      {canEdit && (
        <WeightSheet
          open={open}
          onClose={() => setOpen(false)}
          date={date}
          entry={entry}
          lastEntry={lastEntry}
          unit={unit}
          bodyFatEnabled={bodyFatEnabled}
        />
      )}
    </ListSection>
  );
}
