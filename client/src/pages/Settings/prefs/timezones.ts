/** Case-insensitive match on a zone name, ignoring the difference between "_", "/" and a space ("new york" finds America/New_York). */
export function filterTimezones(zones: string[], query: string): string[] {
  const norm = (s: string) => s.toLowerCase().replace(/[_/]+/g, ' ').trim();
  const q = norm(query);
  if (!q) return zones;
  return zones.filter((z) => norm(z).includes(q));
}
