import { expect, type Page } from '@playwright/test';

/**
 * Navigation helpers for the three-tab shell. Specs go through these instead of
 * re-deriving "which control reaches Settings" so a change to the shell is one
 * edit here. They work at both widths: the tab bar below lg, the sidebar above
 * it — the test ids are `tab-*` and `sidebar-*` and exactly one set is visible.
 */

export type TabName = 'today' | 'trends' | 'settings';

const TAB_PATH: Record<TabName, RegExp> = {
  today: /\/today(\?|$)/,
  trends: /\/trends(\?|$)/,
  settings: /\/settings(\?|$)/,
};

/** Tap a tab (or its sidebar twin) and wait for its root. */
export async function openTab(page: Page, tab: TabName) {
  // Decide by width, not by asking whether the tab bar is visible yet: right
  // after a login the bar may not have painted, and isVisible() does not wait.
  const wide = (page.viewportSize()?.width ?? 1280) >= 1024;
  await page.getByTestId(`${wide ? 'sidebar' : 'tab'}-${tab}`).click();
  await expect(page).toHaveURL(TAB_PATH[tab], { timeout: 10000 });
}

/** From Settings, push one of its rows by its visible title. */
export async function openSettingsRow(page: Page, title: string | RegExp) {
  await page.getByRole('link', { name: title }).click();
}

/** The Today tab is showing: right URL and its large title. */
export async function expectOnToday(page: Page) {
  await expect(page).toHaveURL(/\/today(\?|$)/, { timeout: 15000 });
}

/** Sign out from the only place it lives: the Sign out row on the Settings root. */
export async function logout(page: Page) {
  await page.goto('/settings');
  await page.getByTestId('sign-out').click();
  await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
}

/**
 * Tap Back on the topmost pushed layer. Layers portal into one shared root, so
 * DOM order is not stack order; the stack order is the layer's z-index. While
 * layers are moving (one sliding in, one sliding out, the one below parallaxing
 * away) no Back button is a safe target, so this first waits for every layer to
 * be at rest.
 */
export async function backFromTopLayer(page: Page) {
  await expect(page.locator('[data-stack-layer][data-state="opening"], [data-stack-layer][data-state="closed"]')).toHaveCount(0, { timeout: 10000 });
  const layers = page.locator('[data-stack-layer]');
  const count = await layers.count();
  let top = 0;
  let topZ = -1;
  for (let i = 0; i < count; i++) {
    const z = await layers.nth(i).evaluate((el) => Number(getComputedStyle(el).zIndex) || 0);
    if (z >= topZ) {
      topZ = z;
      top = i;
    }
  }
  await layers.nth(top).getByTestId('nav-back').click();
  await expect(page.locator('[data-stack-layer][data-state="closed"]')).toHaveCount(0, { timeout: 10000 });
}
