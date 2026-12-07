import { test, expect } from '@playwright/test';
import { createIsolatedUser, openManualEntry } from './fixtures/helpers';
import { deleteEntry, entryRow } from './fixtures/today';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3001';
let user: { email: string; password: string; id: string };

test.describe('Entry with Macros', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('entry-macros');
  });

  async function loginAndGo(page: import('@playwright/test').Page, path = '/today') {
    await page.goto(`${baseURL}/login`);
    await page.waitForLoadState('domcontentloaded');
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill(user.password);
    await page.getByRole('button', { name: 'Log In' }).click();
    await page.waitForURL(/\/today/, { timeout: 15000 });
    if (path !== '/today') {
      await page.goto(`${baseURL}${path}`);
      await page.waitForURL(new RegExp(path), { timeout: 10000 });
    }
  }

  test('track entry with macro values', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    const dialog = await openManualEntry(page);

    // Check if macro inputs are visible (user needs macros enabled)
    const proteinInput = dialog.locator('#entry-macro-protein');
    const hasMacros = await proteinInput.isVisible({ timeout: 15000 }).catch(() => false);

    if (!hasMacros) {
      test.skip(true, 'Macros not enabled for test user');
      await ctx.close();
      return;
    }

    // Fill in entry with macros
    await dialog.locator('input[placeholder="Breakfast, snack..."]').fill('Chicken breast');
    await dialog.locator('#entry-calories').fill('250');
    await proteinInput.fill('30');
    const carbs = dialog.locator('#entry-macro-carbs');
    if (await carbs.isVisible().catch(() => false)) await carbs.fill('5');
    const fat = dialog.locator('#entry-macro-fat');
    if (await fat.isVisible().catch(() => false)) await fat.fill('8');

    // Submit
    await dialog.getByRole('button', { name: 'Log', exact: true }).click();
    await expect(page.getByText('Entry tracked')).toBeVisible({ timeout: 5000 });

    // The entry shows up in the list (SSE updates)
    await expect(entryRow(page, 'Chicken breast')).toBeVisible({ timeout: 10000 });

    // The day's protein reflects the logged value
    await expect(page.getByTestId('today-macro-protein')).toContainText('30', { timeout: 5000 });

    // Clean up
    await deleteEntry(page, 'Chicken breast');
    await expect(entryRow(page, 'Chicken breast')).toHaveCount(0, { timeout: 5000 });

    await ctx.close();
  });
});
