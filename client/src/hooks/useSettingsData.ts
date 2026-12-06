import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getSettings } from '@/api/settings';
import { useAuthStore } from '@/stores/authStore';

/** The `/api/settings` payload plus a `refresh` that also re-reads the signed-in user (macros, units and so on live there). */
export function useSettingsData() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['settings'], queryFn: getSettings });
  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['settings'] });
    void useAuthStore.getState().fetchUser();
  }, [queryClient]);
  return { ...query, refresh };
}
