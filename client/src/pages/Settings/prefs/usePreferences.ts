import { useCallback } from 'react';
import { savePreferences } from '@/api/settings';
import { useAuthStore } from '@/stores/authStore';
import { useToastStore } from '@/stores/toastStore';
import { useQueryClient } from '@tanstack/react-query';
import i18n from '@/i18n';

type Prefs = { weight_unit: string; timezone: string; language: string };

/**
 * Saves one preference at a time. The endpoint wants all three, so the others
 * are filled in from the signed-in user. Selection pages commit on tap, so a
 * short "Saved" toast is the confirmation (same one the autosaved forms show).
 */
export function usePreferences() {
  const user = useAuthStore((s) => s.user);
  const addToast = useToastStore((s) => s.addToast);
  const queryClient = useQueryClient();
  return useCallback(async (patch: Partial<Prefs>) => {
    if (!user) return false;
    const body: Prefs = {
      weight_unit: user.weightUnit,
      timezone: user.timezone,
      language: user.language ?? '',
      ...patch,
    };
    try {
      await savePreferences(body);
      await useAuthStore.getState().fetchUser();
      void queryClient.invalidateQueries({ queryKey: ['settings'] });
      addToast('success', i18n.t('status.saved', { ns: 'settings' }));
      return true;
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : i18n.t('errors.failedToSave', { ns: 'common' }));
      return false;
    }
  }, [user, addToast, queryClient]);
}
