import { test, expect } from '@playwright/test';
import { createIsolatedUser, loginUser, openManualEntry, psql } from '../fixtures/helpers';
import { entryRow } from '../fixtures/today';
import { backFromTopLayer } from '../fixtures/nav';

/**
 * The few things only a real WebKit on an iPhone-sized, touch viewport can
 * break: the tab bar's blur, the dark scheme's true black, scroll position
 * across a push. Everything else runs in Chromium; this stays small on purpose
 * because WebKit is the slow, flaky end of the matrix.
 *
 * Runs in the `ios-smoke` project (WebKit, iPhone 15). Set IOS_SMOKE_BROWSER=chromium
 * to dry-run the same assertions where WebKit is not installed.
 */
let user: { email: string; password: string; id: string };

test.describe('iOS smoke', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('ios-smoke');
    psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id}`);
    // Enough rows that Today scrolls on a phone.
    for (let i = 1; i <= 22; i++) {
      const name = `Smoke ${String(i).padStart(2, '0')}`;
      psql(`INSERT INTO calorie_entries (user_id, entry_date, amount, entry_name) VALUES (${user.id}, CURRENT_DATE, ${100 + i}, '${name}')`);
    }
  });

  test('tabs mark the current one with aria-current', async ({ browser }) => {
    const { context, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    await expect(page.getByTestId('tab-today')).toHaveAttribute('aria-current', 'page', { timeout: 15000 });

    await page.getByTestId('tab-trends').click();
    await expect(page.getByTestId('tab-trends')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('tab-today')).not.toHaveAttribute('aria-current', 'page');

    await page.getByTestId('tab-settings').click();
    await expect(page.getByTestId('tab-settings')).toHaveAttribute('aria-current', 'page');
    await context.close();
  });

  test('a manual entry is logged and its row appears', async ({ browser }) => {
    const { context, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    const dialog = await openManualEntry(page);
    await dialog.locator('input[placeholder="Breakfast, snack..."]').fill('iOS smoke meal');
    await dialog.locator('#entry-calories').fill('432');
    await dialog.getByRole('button', { name: 'Log', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 10000 });
    await expect(entryRow(page, 'iOS smoke meal')).toBeVisible({ timeout: 10000 });
    await context.close();
  });

  test('opening an entry and going back keeps the scroll position', async ({ browser }) => {
    const { context, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    const row = entryRow(page, 'Smoke 12');
    await expect(row).toBeVisible({ timeout: 15000 });
    await row.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 120));
    const before = await page.evaluate(() => window.scrollY);
    expect(before).toBeGreaterThan(100);

    await row.click();
    await expect(page.getByTestId('meal-title')).toBeVisible({ timeout: 10000 });
    await page.getByTestId('nav-back').click();
    await expect(page.getByTestId('meal-title')).toBeHidden({ timeout: 10000 });

    const after = await page.evaluate(() => window.scrollY);
    expect(Math.abs(after - before)).toBeLessThan(4);
    await context.close();
  });

  test('Settings drills in two levels and backs out', async ({ browser }) => {
    const { context, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/settings');
    await page.getByTestId('settings-row-account').click();
    await expect(page).toHaveURL(/\/settings\/account$/);
    await page.getByTestId('account-row-password').click();
    await expect(page).toHaveURL(/\/settings\/account\/password$/);

    await backFromTopLayer(page);
    await expect(page).toHaveURL(/\/settings\/account$/);
    await backFromTopLayer(page);
    await expect(page).toHaveURL(/\/settings$/);
    await context.close();
  });

  test.describe('dark scheme', () => {
    test.use({ colorScheme: 'dark' });

    test('the page is true black, as an OLED expects', async ({ browser }) => {
      const { context, page } = await loginUser(browser, user.email, user.password);
      await page.goto('/today');
      await expect(page.getByTestId('tab-today')).toBeVisible({ timeout: 15000 });
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      expect(bg).toBe('rgb(0, 0, 0)');
      await context.close();
    });
  });

  test('the tab bar blurs, and stops blurring under Reduce transparency', async ({ browser }) => {
    const { context, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    const bar = page.getByTestId('tab-bar');
    await expect(bar).toBeVisible({ timeout: 15000 });
    const filter = () => bar.evaluate((el) => {
      const s = getComputedStyle(el);
      return s.backdropFilter || (s as unknown as Record<string, string>).webkitBackdropFilter || 'none';
    });
    expect(await filter()).toContain('blur');

    await page.evaluate(() => { document.documentElement.dataset.transparency = 'reduced'; });
    expect(await filter()).toBe('none');
    await context.close();
  });
});
