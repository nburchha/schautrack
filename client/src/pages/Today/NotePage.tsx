import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getNote, saveNote } from '@/api/notes';
import { useDashboardStore } from '@/stores/dashboardStore';
import { useToastStore } from '@/stores/toastStore';
import { ListSection } from '@/components/ui/List';
import { cn } from '@/lib/utils';

const MAX = 10000;

/**
 * The day's note, full screen. It saves itself — a second after you stop typing
 * and when you leave the field or the page — and a refetch never overwrites
 * keystrokes typed during the save.
 */
export default function NotePage({ userId }: { userId: number }) {
  const { t } = useTranslation('dashboard');
  const queryClient = useQueryClient();
  const date = useDashboardStore((s) => s.selectedDate);
  const [value, setValue] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSaved = useRef('');
  const dirty = useRef(false);
  const latest = useRef('');

  const { data } = useQuery({ queryKey: ['note', userId, date], queryFn: () => getNote(date, userId), enabled: !!date });

  useEffect(() => {
    if (data && !dirty.current) {
      setValue(data.content || '');
      latest.current = data.content || '';
      lastSaved.current = data.content || '';
    }
  }, [data]);

  const save = async (content: string) => {
    if (content === lastSaved.current) return;
    try {
      await saveNote(date, content);
      lastSaved.current = content;
      if (latest.current === content) dirty.current = false;
      void queryClient.invalidateQueries({ queryKey: ['note', userId, date] });
    } catch (err) {
      useToastStore.getState().addToast('error', err instanceof Error ? err.message : t('notes.toastSaveFailed'));
    }
  };

  // Flush on leave: the pending debounce would otherwise be dropped with the page.
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    if (dirty.current) void saveNote(date, latest.current).then(() => queryClient.invalidateQueries({ queryKey: ['note'] }));
  }, [date, queryClient]);

  return (
    <div className="flex flex-col gap-2 pb-8" data-testid="note-page">
      <ListSection footer={<span className={cn('tabular-nums', value.length > MAX - 500 && 'text-red')}>{t('notes.charCount', { count: value.length })}</span>}>
        <textarea
          data-testid="note-input"
          aria-label={t('notes.sectionTitle')}
          value={value}
          maxLength={MAX}
          placeholder={t('notes.placeholder')}
          onChange={(e) => {
            setValue(e.target.value);
            latest.current = e.target.value;
            dirty.current = true;
            if (timer.current) clearTimeout(timer.current);
            const next = e.target.value;
            timer.current = setTimeout(() => void save(next), 1000);
          }}
          onBlur={() => { if (timer.current) clearTimeout(timer.current); void save(value); }}
          className="block min-h-[40dvh] w-full resize-none bg-transparent px-4 py-3 text-body text-label placeholder:text-label-3 focus-visible:outline-none"
        />
      </ListSection>
    </div>
  );
}
