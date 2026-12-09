import { getEntry } from './entries';

/** One cache key per entry and viewer (null = your own), shared by the detail page and the row prefetch. */
export function entryQueryKey(entryId: number, viewUserId?: number) {
  return ['entry', entryId, viewUserId ?? null] as const;
}

export function entryQueryOptions(entryId: number, viewUserId?: number) {
  return { queryKey: entryQueryKey(entryId, viewUserId), queryFn: () => getEntry(entryId, viewUserId) };
}
