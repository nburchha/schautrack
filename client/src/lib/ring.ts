// Ring math for the Today rings: fraction-of-goal and the color a ring draws in.
//
// Colors come from the design tokens (styles/global.css), never literals.
// Status rule: a macro ring is never red — an exceeded macro simply keeps going
// round in a second lap, like Apple Activity. Only the calorie ring turns red,
// and only past its threshold (statusClass `macro-stat--danger`).

const MACRO_COLORS: Record<string, string> = {
  kcal: 'var(--tint)',
  protein: 'var(--protein)',
  carbs: 'var(--carbs)',
  fat: 'var(--fat)',
  fiber: 'var(--fiber)',
  sugar: 'var(--sugar)',
};

/** Percent of the goal, 0–100 (a full neutral ring with no goal, capped at one lap). */
export function ringProgress(value: number, goal: number | null): number {
  if (!goal || goal <= 0) return 100;
  return Math.min(100, Math.max(0, (value / goal) * 100));
}

/**
 * How far round the ring runs. `base` is the first lap, `lap` the second one
 * drawn over it once the goal is passed (both 0–1; a third lap is not drawn).
 */
export function ringLaps(value: number, goal: number | null): { base: number; lap: number } {
  if (!goal || goal <= 0 || value <= 0) return { base: 0, lap: 0 };
  const ratio = value / goal;
  return { base: Math.min(1, ratio), lap: Math.min(1, Math.max(0, ratio - 1)) };
}

export function ringColor(statusClass: string, macroKey: string): string {
  if (macroKey === 'kcal' && statusClass === 'macro-stat--danger') return 'var(--red)';
  return MACRO_COLORS[macroKey] ?? 'var(--tint)';
}
