import type { QueryClient } from '@tanstack/react-query';
import type { SavedFoodPayload } from '@/api/savedFoods';
import type { SavedFood } from '@/types';

/** "250 kcal · 12g protein": what a favorite logs, for its row. Blank values are left out. */
export function favoriteSummary(food: SavedFood, caloriesEnabled = true): string {
  const parts: string[] = [];
  if (caloriesEnabled && food.amount != null) parts.push(`${food.amount} kcal`);
  for (const [key, val] of Object.entries(food.macros)) if (val != null) parts.push(`${val}g ${key}`);
  return parts.join(' · ');
}

/** The payload that would re-create a favorite, for Undo. Use counts are not restored. */
export function snapshotOf(food: SavedFood): SavedFoodPayload {
  return {
    name: food.name,
    emoji: food.emoji,
    amount: food.amount,
    protein_g: food.macros.protein,
    carbs_g: food.macros.carbs,
    fat_g: food.macros.fat,
    fiber_g: food.macros.fiber,
    sugar_g: food.macros.sugar,
  };
}

/** A favorite changed anywhere: the manage list, the Add sheet's quick adds and the day lists all follow. */
export function invalidateFavorites(queryClient: QueryClient): void {
  for (const key of ['savedFoods', 'dashboard', 'day-entries']) void queryClient.invalidateQueries({ queryKey: [key] });
}
