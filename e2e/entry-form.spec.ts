import { test, expect } from '@playwright/test';
import { createIsolatedUser, openAddFood, openManualEntry } from './fixtures/helpers';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3001';
let user: { email: string; password: string; id: string };

test.describe('Entry Form', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('entry-form');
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

  test('form clears after successful submission', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    let dialog = await openManualEntry(page);
    const nameInput = dialog.locator('input[placeholder="Breakfast, snack..."]');

    // Fill name and a macro (works even if cal is auto-calc)
    await nameInput.fill('Clear test');
    const macroInput = dialog.locator('#entry-macro-protein');
    if (await macroInput.isVisible().catch(() => false)) {
      await macroInput.fill('10');
    }

    await dialog.getByRole('button', { name: 'Log', exact: true }).click();
    await expect(page.getByText('Entry tracked')).toBeVisible({ timeout: 5000 });

    // Logging closes the sheet, so "cleared" means: the next time you open
    // it, the form is empty rather than still holding the last entry.
    await expect(page.getByRole('dialog', { name: 'Add food' })).not.toBeVisible({ timeout: 5000 });
    dialog = await openManualEntry(page);
    await expect(dialog.locator('input[placeholder="Breakfast, snack..."]')).toHaveValue('');

    await ctx.close();
  });

  test('the When page changes the entry date', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    const dialog = await openAddFood(page);
    await dialog.getByTestId('add-when').click();
    const when = dialog.getByTestId('when-page');
    await expect(when).toBeVisible();
    const dateInput = when.locator('input[type="date"]');
    await expect(dateInput).toBeVisible();

    const currentDate = await dateInput.inputValue();
    expect(currentDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];
    await dateInput.fill(yesterdayStr);

    await expect(dateInput).toHaveValue(yesterdayStr);

    await ctx.close();
  });

  test('name input trims whitespace on blur', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    const dialog = await openManualEntry(page);
    const nameInput = dialog.locator('input[placeholder="Breakfast, snack..."]');
    await nameInput.fill('  Spaced name  ');
    await nameInput.blur();

    await expect(nameInput).toHaveValue('Spaced name');

    await ctx.close();
  });
});
