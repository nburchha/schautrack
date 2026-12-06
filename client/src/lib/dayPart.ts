/**
 * Tageszeit-Kategorie of an entry: Breakfast, Lunch, Snack, Dinner or Late.
 *
 * Derived, never stored. It is read off the entry's local "HH:MM" (in the
 * creator's time zone, which is what the server hands us), so moving an entry
 * to another time moves it to another section, and the boundaries below can be
 * changed later without a migration. The glossary names the German labels
 * (Frühstück / Mittag / Snack / Abend / Spät); the keys here are the stable ids.
 */
export type DayPart = 'breakfast' | 'lunch' | 'snack' | 'dinner' | 'late';

export const DAY_PARTS: readonly DayPart[] = ['breakfast', 'lunch', 'snack', 'dinner', 'late'];

// Minutes from midnight at which each part starts. `late` wraps past midnight
// and runs until `breakfast` starts again.
const STARTS: readonly [DayPart, number][] = [
  ['breakfast', 5 * 60],
  ['lunch', 11 * 60],
  ['snack', 14 * 60 + 30],
  ['dinner', 17 * 60 + 30],
  ['late', 22 * 60],
];

/** The part of the day an "HH:MM" wall-clock time falls in. Unparseable input counts as `snack`. */
export function dayPartOf(time: string): DayPart {
  const m = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  if (!m) return 'snack';
  const minutes = Number(m[1]) * 60 + Number(m[2]);
  if (minutes >= 24 * 60 || Number(m[2]) > 59) return 'snack';
  let part: DayPart = 'late';
  for (const [name, start] of STARTS) if (minutes >= start) part = name;
  return part;
}

/**
 * Groups entries by part, in the order of the day, keeping each part's entries
 * sorted by time. Parts with no entries are omitted.
 */
export function groupByDayPart<T extends { time: string }>(entries: readonly T[]): { part: DayPart; entries: T[] }[] {
  const buckets = new Map<DayPart, T[]>();
  for (const e of entries) {
    const part = dayPartOf(e.time);
    const list = buckets.get(part) ?? [];
    list.push(e);
    buckets.set(part, list);
  }
  return DAY_PARTS.flatMap((part) => {
    const list = buckets.get(part);
    if (!list) return [];
    // `late` spans midnight: 00:30 is later in the day's rhythm than 23:00.
    const key = (t: string) => (part === 'late' && t < '05:00' ? `1${t}` : `0${t}`);
    return [{ part, entries: [...list].sort((a, b) => key(a.time).localeCompare(key(b.time))) }];
  });
}
