import { describe, expect, it } from 'vitest';
import type { SavedFood } from '@/types';
import { favoriteSummary, snapshotOf } from './favorites';

const food: SavedFood = {
  id: 1, owner: null, name: 'Porridge', emoji: '🥣', amount: 250,
  macros: { protein: 9, carbs: 40, fat: null, fiber: null, sugar: null },
  use_count: 3, last_used_at: null,
};

describe('favoriteSummary', () => {
  it('lists calories and the macros that have a value', () => {
    expect(favoriteSummary(food)).toBe('250 kcal · 9g protein · 40g carbs');
  });
  it('leaves calories out when they are not tracked', () => {
    expect(favoriteSummary(food, false)).toBe('9g protein · 40g carbs');
  });
  it('is empty for a favorite with nothing set', () => {
    expect(favoriteSummary({ ...food, amount: null, macros: { protein: null, carbs: null, fat: null, fiber: null, sugar: null } })).toBe('');
  });
});

describe('snapshotOf', () => {
  it('keeps blanks blank so Undo does not turn "unknown" into 0', () => {
    expect(snapshotOf(food)).toEqual({
      name: 'Porridge', emoji: '🥣', amount: 250,
      protein_g: 9, carbs_g: 40, fat_g: null, fiber_g: null, sugar_g: null,
    });
  });
});
