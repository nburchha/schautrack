/**
 * Paths from before the iOS rework that still resolve. Each entry is
 * [route pattern, target]; `:param` and a trailing `*` carry over, and the query
 * string and hash are always kept (LegacyRedirect). router.tsx mounts one
 * redirect route per row and router.test.tsx exercises every row.
 */
export const LEGACY_REDIRECTS: readonly (readonly [from: string, to: string])[] = [
  ['/dashboard', '/today'],
  ['/entries/:id/*', '/today/entries/:id/*'],
  ['/plan', '/trends/goal'],
  ['/account', '/settings/account'],
  ['/admin', '/settings/admin'],
  ['/delete', '/settings/delete-account'],
];
