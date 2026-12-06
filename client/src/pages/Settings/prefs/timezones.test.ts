import { describe, expect, it } from 'vitest';
import { filterTimezones } from './timezones';

const ZONES = ['America/New_York', 'America/Los_Angeles', 'Europe/Berlin', 'Pacific/Auckland', 'UTC'];

describe('filterTimezones', () => {
  it('returns everything for an empty or blank query', () => {
    expect(filterTimezones(ZONES, '')).toEqual(ZONES);
    expect(filterTimezones(ZONES, '   ')).toEqual(ZONES);
  });
  it('matches the city whatever the case', () => {
    expect(filterTimezones(ZONES, 'berlin')).toEqual(['Europe/Berlin']);
    expect(filterTimezones(ZONES, 'BERLIN')).toEqual(['Europe/Berlin']);
  });
  it('treats a space as the underscore and the slash', () => {
    expect(filterTimezones(ZONES, 'new york')).toEqual(['America/New_York']);
    expect(filterTimezones(ZONES, 'america los')).toEqual(['America/Los_Angeles']);
  });
  it('matches the region part too', () => {
    expect(filterTimezones(ZONES, 'america')).toEqual(['America/New_York', 'America/Los_Angeles']);
  });
  it('returns nothing when there is no match', () => {
    expect(filterTimezones(ZONES, 'atlantis')).toEqual([]);
  });
});
