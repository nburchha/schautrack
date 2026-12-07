import { describe, expect, it } from 'vitest';
import { isTabRoot, tabForPath } from './tabs';

describe('tabs', () => {
  it('maps a pushed path to its tab', () => {
    expect(tabForPath('/settings/account/password')?.key).toBe('settings');
    expect(tabForPath('/today/entries/4')?.key).toBe('today');
    expect(tabForPath('/trends')?.key).toBe('trends');
  });

  it('does not match a path that merely starts with the same letters', () => {
    expect(tabForPath('/todayish')).toBeNull();
    expect(tabForPath('/login')).toBeNull();
  });

  it('knows a tab root from a pushed layer', () => {
    expect(isTabRoot('/today')).toBe(true);
    expect(isTabRoot('/today/')).toBe(true);
    expect(isTabRoot('/today/note')).toBe(false);
  });
});
