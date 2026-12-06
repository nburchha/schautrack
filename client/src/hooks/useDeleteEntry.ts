import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { createEntry, deleteEntry, getEntry } from '@/api/entries';
import { useAuth } from '@/hooks/useAuth';
import { restorePayload } from '@/lib/restoreEntry';
import { useToastStore } from '@/stores/toastStore';
import type { Entry, EntryDetail } from '@/types';

/**
 * Delete an entry with an Undo toast. Read the entry as the server has it
 * (components, exact time eaten) before it is gone, so Undo can rebuild it; if
 * that read fails it still comes back, as a direct entry. The recreated entry
 * gets a new id (the server has no soft-delete).
 *
 * Resolves true when the entry was deleted, so a detail page knows to go back.
 */
export function useDeleteEntry() {
  const { t } = useTranslation('dashboard');
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const { user } = useAuth();

  const refresh = useCallback(() => {
    // The SSE echo only reaches this tab when the write hit the instance holding
    // its stream, so behind a load balancer refresh locally as well.
    for (const key of ['dashboard', 'day-entries', 'overview', 'entry']) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
  }, [queryClient]);

  return useCallback(
    async (entry: Entry): Promise<boolean> => {
      let detail: EntryDetail | null = null;
      try {
        detail = (await getEntry(entry.id)).entry;
      } catch {
        // best effort
      }
      const snapshot = restorePayload(entry, detail, user?.timezone);
      try {
        await deleteEntry(entry.id);
        refresh();
        addToast('success', t('entries.toastDeleted'), {
          label: t('entries.undoLabel'),
          onClick: async () => {
            try {
              await createEntry(snapshot);
              refresh();
            } catch (err) {
              addToast('error', err instanceof Error ? err.message : t('entries.toastRestoreFailed'));
            }
          },
        });
        return true;
      } catch (err) {
        addToast('error', err instanceof Error ? err.message : t('entries.toastDeleteFailed'));
        return false;
      }
    },
    [addToast, refresh, t, user?.timezone],
  );
}
