import { addDays } from '@/lib/week';
import type { DailyStat, SeriesPoint } from '@/types';

/**
 * Plain-data summaries behind Trends' one-sentence insights. Nothing here
 * formats text: the page turns these numbers into a localized sentence, so the
 * sentence can be reworded in a glossary without touching the arithmetic.
 */

/** One bar: a calendar day in the span, with `total` null when nothing was logged. */
export interface DayBar {
  date: string;
  /** Calories logged that day; null = no entries (a gap, never a zero). */
  total: number | null;
  overThreshold: boolean;
  isToday: boolean;
}

/**
 * Every day from `start` to `end` as a bar, oldest first. The server returns
 * only the days it has something to say about, newest first; a day it did not
 * return, or one without entries, becomes a gap.
 */
export function buildBars(stats: DailyStat[], start: string, end: string, todayStr: string): DayBar[] {
  const byDate = new Map(stats.map((s) => [s.date, s]));
  const bars: DayBar[] = [];
  for (let date = start; date <= end; date = addDays(date, 1)) {
    const stat = byDate.get(date);
    const logged = stat != null && stat.status !== 'none' && stat.status !== 'zero' && stat.total > 0;
    bars.push({
      date,
      total: logged ? stat.total : null,
      overThreshold: logged && stat.overThreshold,
      isToday: date === todayStr,
    });
  }
  return bars;
}

export interface CaloriesInsight {
  /** Mean calories over the days that have entries; null when there are none. */
  average: number | null;
  /** Days with entries, today excluded (it is still being filled). */
  loggedDays: number;
  /** Of those, days that did not go past the goal threshold. */
  onTargetDays: number;
  /** Days in the span, today excluded. */
  totalDays: number;
}

/**
 * Today is left out of every figure: a day half eaten would drag the average
 * down and count as "on target" for the wrong reason. Days without entries are
 * left out of the average too — not eating a logged zero is not the same as not
 * logging.
 */
export function caloriesInsight(bars: DayBar[]): CaloriesInsight {
  const past = bars.filter((b) => !b.isToday);
  const logged = past.filter((b) => b.total != null);
  const sum = logged.reduce((acc, b) => acc + (b.total ?? 0), 0);
  return {
    average: logged.length > 0 ? Math.round(sum / logged.length) : null,
    loggedDays: logged.length,
    onTargetDays: logged.filter((b) => !b.overThreshold).length,
    totalDays: past.length,
  };
}

export interface WeightInsight {
  /** Last minus first weigh-in inside the span (negative = lost). */
  delta: number;
  /** Calendar days between the two weigh-ins. */
  days: number;
  /** Most recent weight in the span. */
  latest: number;
}

const DAY_MS = 86_400_000;

/** The change across the weigh-ins that fall inside [start, end]; null with fewer than two. */
export function weightInsight(series: SeriesPoint[], start: string, end: string): WeightInsight | null {
  const inRange = series
    .filter((p) => p.date >= start && p.date <= end)
    .sort((a, b) => a.date.localeCompare(b.date));
  const first = inRange[0];
  const last = inRange[inRange.length - 1];
  if (!first || !last || first.date === last.date) return null;
  const days = Math.round((Date.parse(`${last.date}T00:00:00Z`) - Date.parse(`${first.date}T00:00:00Z`)) / DAY_MS);
  return { delta: Math.round((last.weight - first.weight) * 10) / 10, days, latest: last.weight };
}
