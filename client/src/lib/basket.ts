import type { ComponentMacros } from '@/types';
import type { NewComponent } from '@/api/entries';
import { MAX_GRAMS, MIN_GRAMS } from '@/lib/components';

/**
 * The Add sheet's basket: what the user has picked but not yet logged.
 *
 * Two kinds of line, because the server has two kinds of thing to create:
 *  - `food`: a catalog or barcode food in grams. All of these become the
 *    Komponenten of ONE Eintrag.
 *  - `favorite`: a Favorit (a Direkteintrag template). A favorite is a total,
 *    not a food per 100 g, so it can never be a Komponente: each one is tracked
 *    as its own Eintrag, `quantity` times its values.
 *
 * Pure reducer + helpers; the component and the Log request are thin shells.
 */

export const MAX_BASKET_LINES = 50;

export interface FoodLine {
  kind: 'food';
  key: string;
  /** Catalog id; null for a scanned product that is not in the catalog. */
  foodId: number | null;
  name: string;
  grams: number;
  caloriesPer100g: number;
  macrosPer100g: ComponentMacros;
}

export interface FavoriteLine {
  kind: 'favorite';
  key: string;
  savedFoodId: number;
  name: string;
  quantity: number;
  /** kcal of one portion; null when the favorite has no calories. */
  kcal: number | null;
}

export type BasketLine = FoodLine | FavoriteLine;

export interface BasketState {
  lines: BasketLine[];
}

export type BasketAction =
  | { type: 'addFood'; line: Omit<FoodLine, 'kind' | 'key'> }
  | { type: 'addFavorite'; line: Omit<FavoriteLine, 'kind' | 'key' | 'quantity'>; quantity?: number }
  | { type: 'setGrams'; key: string; grams: number }
  | { type: 'setQuantity'; key: string; quantity: number }
  | { type: 'remove'; key: string }
  | { type: 'clear' };

export const emptyBasket: BasketState = { lines: [] };

export const MAX_QUANTITY = 20;

let counter = 0;
const nextKey = (prefix: string) => `${prefix}-${++counter}`;

export function basketReducer(state: BasketState, action: BasketAction): BasketState {
  switch (action.type) {
    case 'addFood': {
      if (state.lines.length >= MAX_BASKET_LINES) return state;
      const grams = clamp(action.line.grams, MIN_GRAMS, MAX_GRAMS);
      return { lines: [...state.lines, { ...action.line, grams, kind: 'food', key: nextKey('f') }] };
    }
    case 'addFavorite': {
      const quantity = clamp(action.quantity ?? 1, 1, MAX_QUANTITY);
      // The same favorite twice is one line with a higher quantity.
      const existing = state.lines.find((l): l is FavoriteLine => l.kind === 'favorite' && l.savedFoodId === action.line.savedFoodId);
      if (existing) {
        return {
          lines: state.lines.map((l) =>
            l === existing ? { ...existing, quantity: clamp(existing.quantity + quantity, 1, MAX_QUANTITY) } : l,
          ),
        };
      }
      if (state.lines.length >= MAX_BASKET_LINES) return state;
      return { lines: [...state.lines, { ...action.line, quantity, kind: 'favorite', key: nextKey('v') }] };
    }
    case 'setGrams':
      return {
        lines: state.lines.map((l) => (l.kind === 'food' && l.key === action.key ? { ...l, grams: clamp(action.grams, MIN_GRAMS, MAX_GRAMS) } : l)),
      };
    case 'setQuantity':
      return {
        lines: state.lines.map((l) => (l.kind === 'favorite' && l.key === action.key ? { ...l, quantity: clamp(action.quantity, 1, MAX_QUANTITY) } : l)),
      };
    case 'remove':
      return { lines: state.lines.filter((l) => l.key !== action.key) };
    case 'clear':
      return emptyBasket;
  }
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number.isFinite(n) ? n : min));
}

/** kcal of one line. */
export function lineKcal(line: BasketLine): number {
  if (line.kind === 'food') return (line.caloriesPer100g * line.grams) / 100;
  return (line.kcal ?? 0) * line.quantity;
}

export function basketKcal(state: BasketState): number {
  return Math.round(state.lines.reduce((sum, l) => sum + lineKcal(l), 0));
}

export function basketCount(state: BasketState): number {
  return state.lines.length;
}

export interface LogPlan {
  /** Komponenten of the one Eintrag the catalog lines become; empty when there are none. */
  components: NewComponent[];
  /** Name for that Eintrag: the food's own name for a single line, none otherwise. */
  entryName: string | undefined;
  /** One tracked Eintrag per favorite. */
  favorites: { savedFoodId: number; quantity: number }[];
}

/** What logging the basket sends to the server. */
export function planLog(state: BasketState): LogPlan {
  const foods = state.lines.filter((l): l is FoodLine => l.kind === 'food');
  const components: NewComponent[] = foods.map((f) =>
    f.foodId != null
      ? { food_id: f.foodId, grams: f.grams }
      : {
          name: f.name,
          grams: f.grams,
          calories_per_100g: f.caloriesPer100g,
          protein_g: f.macrosPer100g.protein_g,
          carbs_g: f.macrosPer100g.carbs_g,
          fat_g: f.macrosPer100g.fat_g,
          fiber_g: f.macrosPer100g.fiber_g,
          sugar_g: f.macrosPer100g.sugar_g,
        },
  );
  return {
    components,
    entryName: foods.length === 1 ? foods[0]?.name : undefined,
    favorites: state.lines
      .filter((l): l is FavoriteLine => l.kind === 'favorite')
      .map((l) => ({ savedFoodId: l.savedFoodId, quantity: l.quantity })),
  };
}
