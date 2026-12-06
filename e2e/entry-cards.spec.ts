import { test, expect } from '@playwright/test';
import { psql, createIsolatedUser, loginUser } from './fixtures/helpers';
import { addDirectEntry, entryRow } from './fixtures/today';

let user: { email: string; password: string; id: string };

test.describe('Entry Cards', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('entry-cards');
  });

  test.afterAll(() => {
    psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id}`);
  });

  test('entry rows show calories and a macro footnote', async ({ browser }) => {
    const { context: ctx, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    await page.waitForLoadState('domcontentloaded');

    await addDirectEntry(page, { name: 'Card Test', kcal: 300, macros: { protein: 20 } });
    await expect(page.getByText('Entry tracked')).toBeVisible({ timeout: 5000 });

    const row = entryRow(page, 'Card Test').first();
    await expect(row).toBeVisible({ timeout: 8000 });
    // The row's value column is the calories; the footnote carries the time and any tracked macro.
    await expect(row).toContainText('300');
    if (await page.getByTestId('today-macro-protein').isVisible().catch(() => false)) {
      await expect(row).toContainText(/P 20/);
    }

    await ctx.close();
  });
});
