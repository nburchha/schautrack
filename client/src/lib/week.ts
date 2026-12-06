/**
 * Calendar-date helpers for the week strip and month calendar. Dates are
 * "YYYY-MM-DD" strings in the account's own calendar; everything here works in
 * UTC on those strings so a DST change or the browser's zone can never shift a
 * day.
 */

const DAY_MS = 86_400_000;

function toUtc(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

function fromUtc(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function addDays(date: string, days: number): string {
  return fromUtc(toUtc(date) + days * DAY_MS);
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayIndex(date: string): number {
  return (new Date(toUtc(date)).getUTCDay() + 6) % 7;
}

/** The Monday of the week `date` falls in. */
export function startOfWeek(date: string): string {
  return addDays(date, -weekdayIndex(date));
}

/** Monday through Sunday of the week containing `date`. */
export function weekDays(date: string): string[] {
  const start = startOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function startOfMonth(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

export function endOfMonth(date: string): string {
  const [y, m] = date.split('-').map(Number);
  return fromUtc(Date.UTC(y ?? 1970, m ?? 1, 0));
}

export function addMonths(date: string, months: number): string {
  const [y, m] = date.split('-').map(Number);
  return fromUtc(Date.UTC(y ?? 1970, (m ?? 1) - 1 + months, 1));
}

/**
 * The cells of a month grid, Monday first: leading and trailing days of the
 * neighbouring months pad it to whole weeks.
 */
export function monthGrid(date: string): string[] {
  const first = startOfMonth(date);
  const last = endOfMonth(date);
  const start = startOfWeek(first);
  const end = addDays(startOfWeek(last), 6);
  const days: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  return days;
}

/** Whole days from `a` to `b` (b - a). */
export function diffDays(a: string, b: string): number {
  return Math.round((toUtc(b) - toUtc(a)) / DAY_MS);
}

export function clampDate(date: string, min: string, max: string): string {
  return date < min ? min : date > max ? max : date;
}
