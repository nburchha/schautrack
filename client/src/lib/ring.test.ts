import { describe, it, expect } from 'vitest';
import { ringProgress, ringColor, ringLaps } from './ring';

describe('ringProgress', () => {
  it('computes percent toward goal', () => expect(ringProgress(50, 200)).toBe(25));
  it('caps at 100', () => expect(ringProgress(300, 200)).toBe(100));
  it('is 100 (full neutral ring) with no goal', () => expect(ringProgress(50, null)).toBe(100));
  it('is 100 with goal 0 (avoid div-by-zero)', () => expect(ringProgress(50, 0)).toBe(100));
  it('is 0 for zero value with goal', () => expect(ringProgress(0, 200)).toBe(0));
});

describe('ringLaps', () => {
  it('is empty with no value or no goal', () => {
    expect(ringLaps(0, 200)).toEqual({ base: 0, lap: 0 });
    expect(ringLaps(50, null)).toEqual({ base: 0, lap: 0 });
  });
  it('fills the first lap under the goal', () => expect(ringLaps(50, 200)).toEqual({ base: 0.25, lap: 0 }));
  it('starts a second lap past the goal', () => expect(ringLaps(300, 200)).toEqual({ base: 1, lap: 0.5 }));
  it('stops at two laps', () => expect(ringLaps(900, 200)).toEqual({ base: 1, lap: 1 }));
});

describe('ringColor', () => {
  it('is the tint for calories on target', () => expect(ringColor('macro-stat--success', 'kcal')).toBe('var(--tint)'));
  it('is red only for calories past the threshold', () => expect(ringColor('macro-stat--danger', 'kcal')).toBe('var(--red)'));
  it('never paints a macro red', () => expect(ringColor('macro-stat--danger', 'fat')).toBe('var(--fat)'));
  it('uses the macro color', () => expect(ringColor('', 'protein')).toBe('var(--protein)'));
  it('falls back to the tint for an unknown macro', () => expect(ringColor('', 'nope')).toBe('var(--tint)'));
});
