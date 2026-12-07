import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getOverview } from '@/api/overview';

/**
 * Per-day totals for a span (week strip, month calendar, Trends, a linked
 * person's strip). Same key shape everywhere — `['overview', userId, start, end]`
 * — so the cache is shared and one SSE invalidation refreshes all of them.
 * The previous span stays on screen while the next one loads, so swiping weeks
 * never flashes empty rings.
 */
export function useOverview({ userId, start, end, range, enabled = true }: {
  userId?: number;
  start?: string;
  end?: string;
  range?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: ['overview', userId ?? 'self', start ?? range ?? null, end ?? null],
    queryFn: () => getOverview({ userId, start, end, range }),
    enabled,
    placeholderData: keepPreviousData,
  });
}
