import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getNote } from '@/api/notes';
import { ListSection, NavigationRow, ValueRow } from '@/components/ui/List';

/**
 * The day's note as a row with its first line; your own opens the editor page,
 * a linked account's is shown in full and read-only. Absent when notes are off
 * (or, for a linked account, empty — there is nothing to open).
 */
export default function NoteRow({ date, userId, canEdit }: { date: string; userId: number; canEdit: boolean }) {
  const { t } = useTranslation('dashboard');
  const { data } = useQuery({
    queryKey: ['note', userId, date],
    queryFn: () => getNote(date, userId),
    enabled: !!date && !!userId,
  });
  if (!data?.enabled) return null;
  const content = (data.content ?? '').trim();
  if (!canEdit && !content) return null;
  const firstLine = content.split('\n')[0] ?? '';

  return (
    <ListSection data-testid="note-section">
      {canEdit ? (
        <NavigationRow
          to="/today/note"
          data-testid="note-row"
          title={t('notes.sectionTitle')}
          value={firstLine || t('notes.addNote')}
        />
      ) : (
        <ValueRow data-testid="note-row" title={t('notes.sectionTitle')} subtitle={<span className="whitespace-pre-wrap text-label">{content}</span>} />
      )}
    </ListSection>
  );
}
