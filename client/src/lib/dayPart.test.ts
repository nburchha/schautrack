import { describe, expect, it } from 'vitest';
import { dayPartOf, groupByDayPart } from './dayPart';

describe('dayPartOf', () => {
  it.each([
    ['05:00', 'breakfast'],
    ['10:59', 'breakfast'],
    ['11:00', 'lunch'],
    ['14:29', 'lunch'],
    ['14:30', 'snack'],
    ['17:29', 'snack'],
    ['17:30', 'dinner'],
    ['21:59', 'dinner'],
    ['22:00', 'late'],
    ['23:59', 'late'],
    ['00:00', 'late'],
    ['04:59', 'late'],
  ])('%s is %s', (time, part) => {
    expect(dayPartOf(time)).toBe(part);
  });

  it('accepts a single-digit hour and trailing seconds', () => {
    expect(dayPartOf('8:05')).toBe('breakfast');
    expect(dayPartOf('12:00:30')).toBe('lunch');
  });

  it('falls back to snack on garbage', () => {
    expect(dayPartOf('')).toBe('snack');
    expect(dayPartOf('soon')).toBe('snack');
    expect(dayPartOf('25:00')).toBe('snack');
    expect(dayPartOf('10:75')).toBe('snack');
  });
});

describe('groupByDayPart', () => {
  it('orders parts through the day, skips empty ones and sorts within a part', () => {
    const entries = [
      { id: 1, time: '19:00' },
      { id: 2, time: '08:30' },
      { id: 3, time: '07:10' },
      { id: 4, time: '23:30' },
      { id: 5, time: '00:20' },
    ];
    const groups = groupByDayPart(entries);
    expect(groups.map((g) => g.part)).toEqual(['breakfast', 'dinner', 'late']);
    expect(groups[0]?.entries.map((e) => e.id)).toEqual([3, 2]);
    // After midnight is the end of the late section, not its start.
    expect(groups[2]?.entries.map((e) => e.id)).toEqual([4, 5]);
  });

  it('returns nothing for no entries', () => {
    expect(groupByDayPart([])).toEqual([]);
  });
});
