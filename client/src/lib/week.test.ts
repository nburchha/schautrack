import { describe, expect, it } from 'vitest';
import { addDays, addMonths, clampDate, diffDays, endOfMonth, monthGrid, startOfMonth, startOfWeek, weekDays, weekdayIndex } from './week';

describe('week', () => {
  it('starts weeks on Monday', () => {
    // 2026-12-06 is a Sunday.
    expect(weekdayIndex('2026-12-06')).toBe(6);
    expect(startOfWeek('2026-12-06')).toBe('2026-11-30');
    expect(startOfWeek('2026-11-30')).toBe('2026-11-30');
    expect(weekDays('2026-12-03')).toEqual([
      '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06',
    ]);
  });

  it('adds days across month, year and leap boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('is not shifted by a DST change', () => {
    // Clocks change on 2026-03-29 in Europe; a day is still a day here.
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(diffDays('2026-03-28', '2026-03-30')).toBe(2);
  });

  it('finds month ends', () => {
    expect(startOfMonth('2026-12-17')).toBe('2026-12-01');
    expect(endOfMonth('2026-12-17')).toBe('2026-12-31');
    expect(endOfMonth('2028-02-10')).toBe('2028-02-29');
    expect(addMonths('2026-12-17', 1)).toBe('2027-01-01');
    expect(addMonths('2026-01-31', -1)).toBe('2025-12-01');
  });

  it('builds whole-week month grids', () => {
    const grid = monthGrid('2026-12-17');
    expect(grid[0]).toBe('2026-11-30');
    expect(grid.at(-1)).toBe('2027-01-03');
    expect(grid.length % 7).toBe(0);
    // February 2027 starts on a Monday and ends on a Sunday: exactly four rows.
    expect(monthGrid('2027-02-10')).toHaveLength(28);
  });

  it('clamps', () => {
    expect(clampDate('2026-01-01', '2026-02-01', '2026-03-01')).toBe('2026-02-01');
    expect(clampDate('2026-04-01', '2026-02-01', '2026-03-01')).toBe('2026-03-01');
    expect(clampDate('2026-02-15', '2026-02-01', '2026-03-01')).toBe('2026-02-15');
  });
});
