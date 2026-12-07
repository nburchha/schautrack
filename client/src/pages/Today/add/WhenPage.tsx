import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ListSection } from '@/components/ui/List';
import { Button } from '@/components/ui/Button';

export interface When {
  date: string;
  /** HH:MM, or '' for "now" (the entry falls back to the moment it is created). */
  time: string;
}

/** Which day and time the next Log is for. Native pickers: the OS knows the locale. */
export default function WhenPage({ when, todayStr, onChange, onDone }: {
  when: When;
  todayStr: string;
  onChange: (when: When, touchedTime?: boolean) => void;
  onDone: () => void;
}) {
  const { t } = useTranslation('dashboard');
  const field = 'h-9 rounded-[10px] bg-fill-3 px-3 text-body text-label tabular-nums focus-visible:outline-none';
  return (
    <div className="flex flex-col gap-5 pt-2" data-testid="when-page">
      <ListSection footer={t('add.whenFooter')}>
        <label className="flex min-h-11 items-center justify-between gap-3 px-4 py-1.5">
          <span className="text-body">{t('add.date')}</span>
          <input
            type="date"
            aria-label={t('entries.entryDateAriaLabel')}
            max={todayStr}
            value={when.date}
            onChange={(e) => e.target.value && onChange({ ...when, date: e.target.value })}
            className={field}
          />
        </label>
        <div className="flex min-h-11 items-center justify-between gap-3 px-4 py-1.5" data-testid="entry-form-time">
          <label htmlFor="when-time" className="text-body">{t('entries.timeLabel')}</label>
          <span className="flex items-center gap-2">
            <input
              id="when-time"
              type="time"
              value={when.time}
              onChange={(e) => onChange({ ...when, time: e.target.value }, true)}
              className={field}
              data-testid="entry-form-time-input"
            />
            {when.time && (
              <button
                type="button"
                aria-label={t('entries.timeClearLabel')}
                data-testid="entry-form-time-clear"
                onClick={() => onChange({ ...when, time: '' }, true)}
                className="press-fade grid size-7 place-items-center rounded-full bg-fill-3 text-label-2"
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
            )}
          </span>
        </div>
      </ListSection>
      <Button onClick={onDone}>{t('add.done')}</Button>
    </div>
  );
}
