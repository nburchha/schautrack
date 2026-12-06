import { expect, type Locator } from '@playwright/test';

// The Today panel never signals a macro miss with colour: a min-goal that is not
// reached yet is no failure, and an exceeded limit is shown by its numbers.
// So nothing inside it may be painted red (destructive) or amber (warning).
// The one deliberate exception is calories past the account's threshold: the
// ring and the "N kcal over" line may turn red (pass them as `except`).
const WARNING_COLORS = new Set([
  'rgb(255, 59, 48)', // --red, light (#FF3B30)
  'rgb(255, 69, 58)', // --red, dark (#FF453A)
  'rgb(255, 149, 0)', // --orange, light (#FF9500)
  'rgb(255, 159, 10)', // --orange, dark (#FF9F0A)
  // The pre-rework Tailwind reds, kept so a stray legacy class still fails.
  'rgb(239, 68, 68)',
  'rgb(245, 158, 11)',
]);

/** Fails when the locator or any descendant is painted in a warning colour. */
export async function expectNoWarningColors(root: Locator, opts: { except?: string } = {}) {
  const painted = await root.evaluate((el, [warning, except]) => {
    const found: string[] = [];
    for (const node of [el, ...Array.from(el.querySelectorAll('*'))]) {
      if (except && node.closest(except)) continue;
      // Theme colours can compute to oklch(), so also reject status class names.
      if (/destructive|danger|warning|\bred-|\bamber-|\b(?:bg|text|border)-(?:red|orange)\b|macro-stat--/.test(node.getAttribute('class') ?? '')) {
        found.push(`${node.tagName}.class=${node.getAttribute('class')}`);
      }
      const style = getComputedStyle(node);
      for (const prop of ['color', 'backgroundColor', 'borderTopColor', 'boxShadow'] as const) {
        if (warning.some((w) => style[prop].includes(w))) found.push(`${node.tagName}.${prop}=${style[prop]}`);
      }
    }
    return found;
  }, [[...WARNING_COLORS], opts.except ?? ''] as const);
  expect(painted).toEqual([]);
}
