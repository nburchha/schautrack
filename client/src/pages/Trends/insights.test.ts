import { describe, expect, it } from 'vitest';
import type { DailyStat } from '@/types';
import { buildBars, caloriesInsight, weightInsight } from './insights';

const stat = (date: string, total: number, status: DailyStat['status'], overThreshold = false): DailyStat => ({ date, total, status, overThreshold });

describe('buildBars', () => {
  it('returns one bar per day, oldest first, with gaps for days the server skipped', () => {
    const bars = buildBars([stat('2026-01-03', 1800, 'under'), stat('2026-01-01', 2400, 'over_threshold', true)], '2026-01-01', '2026-01-04', '2026-01-04');
    expect(bars.map((b) => b.date)).toEqual(['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04']);
    expect(bars.map((b) => b.total)).toEqual([2400, null, 1800, null]);
    expect(bars[0]?.overThreshold).toBe(true);
    expect(bars[3]?.isToday).toBe(true);
  });

  it('treats a day with no entries — or entries summing to zero — as a gap, never as a zero bar', () => {
    const bars = buildBars([stat('2026-01-01', 0, 'none'), stat('2026-01-02', 0, 'zero')], '2026-01-01', '2026-01-02', '2026-01-09');
    expect(bars.map((b) => b.total)).toEqual([null, null]);
  });

  it('does not mark a gap as over the threshold even if the stat says so', () => {
    const bars = buildBars([stat('2026-01-01', 0, 'none', true)], '2026-01-01', '2026-01-01', '2026-01-09');
    expect(bars[0]?.overThreshold).toBe(false);
  });
});

describe('caloriesInsight', () => {
  const bars = buildBars(
    [stat('2026-01-01', 2000, 'under'), stat('2026-01-02', 3000, 'over_threshold', true), stat('2026-01-04', 500, 'under')],
    '2026-01-01',
    '2026-01-05',
    '2026-01-04',
  );

  it('averages only the logged days and leaves today out', () => {
    const insight = caloriesInsight(bars);
    // 2000 and 3000 count; the 500 logged today so far does not.
    expect(insight.average).toBe(2500);
    expect(insight.loggedDays).toBe(2);
    expect(insight.totalDays).toBe(4);
  });

  it('counts a day as on target unless it went past the threshold', () => {
    expect(caloriesInsight(bars).onTargetDays).toBe(1);
  });

  it('has no average when nothing was logged', () => {
    const empty = buildBars([], '2026-01-01', '2026-01-03', '2026-01-03');
    expect(caloriesInsight(empty)).toEqual({ average: null, loggedDays: 0, onTargetDays: 0, totalDays: 2 });
  });
});

describe('weightInsight', () => {
  const series = [
    { date: '2025-12-01', weight: 90 },
    { date: '2026-01-02', weight: 82.4 },
    { date: '2026-01-10', weight: 81.9 },
    { date: '2026-01-20', weight: 80.7 },
  ];

  it('is the change between the first and last weigh-in inside the span', () => {
    expect(weightInsight(series, '2026-01-01', '2026-01-31')).toEqual({ delta: -1.7, days: 18, latest: 80.7 });
  });

  it('ignores weigh-ins outside the span', () => {
    expect(weightInsight(series, '2026-01-05', '2026-01-15')).toBeNull();
  });

  it('needs two different days', () => {
    expect(weightInsight([{ date: '2026-01-02', weight: 80 }], '2026-01-01', '2026-01-31')).toBeNull();
  });

  it('works for a gain and is independent of input order', () => {
    expect(weightInsight([...series].reverse(), '2025-11-01', '2026-01-31')).toEqual({ delta: -9.3, days: 50, latest: 80.7 });
    expect(weightInsight([{ date: '2026-01-01', weight: 70 }, { date: '2026-01-08', weight: 71.2 }], '2026-01-01', '2026-01-31')?.delta).toBe(1.2);
  });
});
