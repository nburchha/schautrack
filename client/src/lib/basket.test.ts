import { describe, expect, it } from 'vitest';
import { basketCount, basketKcal, basketReducer, emptyBasket, lineKcal, MAX_BASKET_LINES, planLog, type BasketState } from './basket';

const macros = { protein_g: 3, carbs_g: 20, fat_g: 1, fiber_g: null, sugar_g: 2 };
const oats = { foodId: 1, name: 'Oats', grams: 50, caloriesPer100g: 370, macrosPer100g: macros };
const apple = { foodId: 2, name: 'Apple', grams: 150, caloriesPer100g: 52, macrosPer100g: macros };
const bar = { savedFoodId: 9, name: 'Protein bar', kcal: 210 };

function build(...actions: Parameters<typeof basketReducer>[1][]): BasketState {
  return actions.reduce(basketReducer, emptyBasket);
}

describe('basketReducer', () => {
  it('adds food lines with keys and computes kcal', () => {
    const s = build({ type: 'addFood', line: oats }, { type: 'addFood', line: apple });
    expect(basketCount(s)).toBe(2);
    expect(new Set(s.lines.map((l) => l.key)).size).toBe(2);
    expect(lineKcal(s.lines[0]!)).toBeCloseTo(185);
    expect(basketKcal(s)).toBe(Math.round(185 + 78));
  });

  it('clamps grams to the supported range', () => {
    const s = build({ type: 'addFood', line: { ...oats, grams: 99999 } });
    expect(s.lines[0]).toMatchObject({ grams: 10000 });
    const t = basketReducer(s, { type: 'setGrams', key: s.lines[0]!.key, grams: 0 });
    expect((t.lines[0] as { grams: number }).grams).toBeGreaterThan(0);
  });

  it('merges the same favorite into a higher quantity, capped', () => {
    let s = build({ type: 'addFavorite', line: bar }, { type: 'addFavorite', line: bar });
    expect(s.lines).toHaveLength(1);
    expect(s.lines[0]).toMatchObject({ quantity: 2 });
    expect(basketKcal(s)).toBe(420);
    s = basketReducer(s, { type: 'addFavorite', line: bar, quantity: 100 });
    expect(s.lines[0]).toMatchObject({ quantity: 20 });
  });

  it('sets quantity only on favorites and grams only on foods', () => {
    const s = build({ type: 'addFood', line: oats }, { type: 'addFavorite', line: bar });
    const [food, fav] = s.lines;
    expect(basketReducer(s, { type: 'setQuantity', key: food!.key, quantity: 5 })).toEqual(s);
    expect(basketReducer(s, { type: 'setGrams', key: fav!.key, grams: 5 })).toEqual(s);
  });

  it('removes and clears', () => {
    const s = build({ type: 'addFood', line: oats }, { type: 'addFood', line: apple });
    const t = basketReducer(s, { type: 'remove', key: s.lines[0]!.key });
    expect(t.lines.map((l) => l.name)).toEqual(['Apple']);
    expect(basketReducer(t, { type: 'clear' })).toEqual(emptyBasket);
  });

  it('stops at the line limit', () => {
    let s = emptyBasket;
    for (let i = 0; i < MAX_BASKET_LINES + 5; i++) s = basketReducer(s, { type: 'addFood', line: oats });
    expect(s.lines).toHaveLength(MAX_BASKET_LINES);
  });

  it('counts a favorite without calories as zero kcal', () => {
    const s = build({ type: 'addFavorite', line: { savedFoodId: 3, name: 'Water', kcal: null } });
    expect(basketKcal(s)).toBe(0);
  });
});

describe('planLog', () => {
  it('turns all food lines into the components of one entry and each favorite into its own', () => {
    const s = build(
      { type: 'addFood', line: oats },
      { type: 'addFavorite', line: bar, quantity: 2 },
      { type: 'addFood', line: apple },
    );
    const plan = planLog(s);
    expect(plan.components).toEqual([
      { food_id: 1, grams: 50 },
      { food_id: 2, grams: 150 },
    ]);
    expect(plan.entryName).toBeUndefined();
    expect(plan.favorites).toEqual([{ savedFoodId: 9, quantity: 2 }]);
  });

  it('names the entry after a single food', () => {
    expect(planLog(build({ type: 'addFood', line: oats })).entryName).toBe('Oats');
  });

  it('sends a scanned product that is not in the catalog as an ad-hoc component', () => {
    const plan = planLog(build({ type: 'addFood', line: { ...oats, foodId: null, name: 'Scanned' } }));
    expect(plan.components[0]).toEqual({
      name: 'Scanned',
      grams: 50,
      calories_per_100g: 370,
      protein_g: 3,
      carbs_g: 20,
      fat_g: 1,
      fiber_g: null,
      sugar_g: 2,
    });
  });

  it('plans nothing for an empty basket', () => {
    expect(planLog(emptyBasket)).toEqual({ components: [], entryName: undefined, favorites: [] });
  });
});
