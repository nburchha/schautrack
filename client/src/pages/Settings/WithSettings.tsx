import type { ReactNode } from 'react';
import type { SettingsData } from '@/types';
import { useSettingsData } from '@/hooks/useSettingsData';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { QueryError } from '@/components/ui/QueryError';

/** Loads `/api/settings` once for a settings page and hands the result to its body. */
export default function WithSettings({ children }: { children: (data: SettingsData, refresh: () => void) => ReactNode }) {
  const { data, isError, error, isFetching, refetch, refresh } = useSettingsData();
  if (isError && !data) return <QueryError error={error} onRetry={() => void refetch()} retrying={isFetching} />;
  if (!data) return <PageSkeleton />;
  return <>{children(data, refresh)}</>;
}
