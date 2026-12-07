import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getDashboard } from '@/api/entries';

/**
 * Account-level settings the Today screen needs (units, which macros are on, AI
 * availability, linked accounts, the server's idea of "today"). One query, key
 * `['dashboard']`, shared by Today, the Add sheet and Entry detail; the SSE
 * stream revalidates it.
 */
export function useDashboardConfig(enabled = true) {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: () => getDashboard({}),
    enabled,
    placeholderData: keepPreviousData,
  });
}
