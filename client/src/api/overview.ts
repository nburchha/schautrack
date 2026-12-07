import { api } from './client';
import type { DailyStat } from '@/types';

/** GET /overview: per-day totals and status for a date span, for yourself or a linked account. */
export interface OverviewResponse {
  ok: boolean;
  userId: number;
  /** Today's Tagesziel (calories); null = no goal. */
  dailyGoal: number | null;
  goalThreshold: number;
  todayTotal: number;
  todayStr: string;
  goalStatus: string;
  goalDelta: number | null;
  /** Newest first, as the server builds it. */
  dailyStats: DailyStat[];
  dayOptions: string[];
  range: { start: string; end: string };
}

export function getOverview(params: { start?: string; end?: string; range?: number; userId?: number }) {
  const qs = new URLSearchParams();
  if (params.range) qs.set('range', String(params.range));
  if (params.start) qs.set('start', params.start);
  if (params.end) qs.set('end', params.end);
  if (params.userId) qs.set('user', String(params.userId));
  return api<OverviewResponse>(`/overview?${qs}`, { headers: { Accept: 'application/json' } });
}
