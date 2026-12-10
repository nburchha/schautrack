import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getDayEntries } from '@/api/entries';
import { getWeightDay } from '@/api/weight';
import type { DayGoal, Entry } from '@/types';

/** Sum of every macro over a list of entries; unknown values are skipped. */
export function sumEntryMacros(entries: readonly Entry[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const e of entries) {
    if (!e.macros) continue;
    for (const [key, val] of Object.entries(e.macros)) {
      if (val != null) totals[key] = (totals[key] || 0) + val;
    }
  }
  return totals;
}

/**
 * Everything one day of one account needs: its entries, its Tagesziel and its
 * weight. Used by Today (own account) and by the person view (a linked one).
 *
 * Switching DAY keeps the previous day on screen while the next loads (no
 * flicker); switching ACCOUNT must not — it would show one account's goal and
 * entries under another's name. Both keys are `[name, userId, date]`, so the
 * placeholder is only reused when the user id (index 1) is unchanged.
 */
export function useDayData({ userId, date, nutrition = true, weight = true }: {
  userId: number | undefined;
  date: string;
  /** Skip the entries query (the viewer is not allowed to see them). */
  nutrition?: boolean;
  weight?: boolean;
}) {
  const keepSameUser = <T,>(prev: T | undefined, prevQuery?: { queryKey: readonly unknown[] }) =>
    prevQuery?.queryKey[1] === userId ? prev : undefined;

  const day = useQuery({
    queryKey: ['day-entries', userId, date],
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- `enabled` gates this on userId being set
    queryFn: () => getDayEntries(userId!, date),
    enabled: !!userId && !!date && nutrition,
    placeholderData: keepSameUser,
  });

  const weightQuery = useQuery({
    queryKey: ['weight', userId, date],
    queryFn: () => getWeightDay(date, userId),
    enabled: !!userId && !!date && weight,
    placeholderData: keepSameUser,
  });

  const entries = day.data?.entries;
  const total = useMemo(() => (entries ?? []).reduce((sum, e) => sum + (e.amount || 0), 0), [entries]);
  const macroTotals = useMemo(() => sumEntryMacros(entries ?? []), [entries]);

  // Placeholder data from a neighbouring day is never presented as this day's goal.
  const goal: DayGoal | undefined = day.data?.goal?.date === date ? day.data.goal : undefined;

  // Which nutrients the account tracks (not what the day's numbers are): lets the
  // summary card stay mounted, rings zeroed, while a neighbouring day loads.
  const loadingGoal: DayGoal | undefined = goal ? undefined : day.isPlaceholderData ? day.data?.goal : undefined;

  return {
    entries: entries ?? [],
    goal,
    /** The previous day's goal while this day loads — for its shape only, never its numbers. */
    loadingGoal,
    total,
    macroTotals,
    weight: weightQuery.data?.entry ?? null,
    lastWeight: weightQuery.data?.lastWeight ?? null,
    /** No data for this day yet (first load, or an account switch). */
    pending: day.isPending,
    /** The entries on screen belong to a neighbouring day while this one loads. */
    stale: day.isPlaceholderData,
    isError: day.isError,
    error: day.error,
    refetch: day.refetch,
  };
}
