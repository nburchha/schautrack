import { test, expect } from '@playwright/test';
import { createIsolatedUser } from './fixtures/helpers';
import { chooseOption, selectedValue } from './fixtures/select';
import { logWeight } from './fixtures/today';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3001';
let user: { email: string; password: string; id: string };

test.describe.serial('Weight Tracking', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('weight');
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

  test('track and delete weight entry', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    await logWeight(page, '75.5');
    await expect(page.getByText('Weight tracked')).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('weight-value')).toContainText('75.5', { timeout: 5000 });

    // The sheet offers Delete only while the day has a weight, so it appearing
    // is proof the entry was persisted server-side.
    await page.getByTestId('weight-row').click();
    const deleteBtn = page.getByRole('button', { name: 'Delete weight entry' });
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();
    await expect(page.getByTestId('weight-sheet')).toBeHidden({ timeout: 5000 });

    // ...and the row falls back to its empty state.
    await expect(page.getByTestId('weight-value')).not.toContainText('75.5', { timeout: 5000 });

    await ctx.close();
  });

  test('weight entry overwrites on same day', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    await logWeight(page, '70');
    await expect(page.getByText('Weight tracked')).toBeVisible({ timeout: 5000 });
    // Wait for toast to clear before second save to avoid overlap
    await expect(page.getByText('Weight tracked')).not.toBeVisible({ timeout: 8000 });

    await logWeight(page, '75');
    await expect(page.getByText('Weight tracked')).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('weight-value')).toContainText('75', { timeout: 5000 });

    // Cleanup
    await page.getByTestId('weight-row').click();
    await page.getByRole('button', { name: 'Delete weight entry' }).click();
    await expect(page.getByTestId('weight-sheet')).toBeHidden({ timeout: 5000 });

    await ctx.close();
  });

  test('weight unit label reflects settings selection', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    // Go to Settings and switch the weight unit
    await page.goto(`${baseURL}/settings/tracking`);
    await page.waitForURL(/\/settings/);
    const weightUnitSelect = page.locator('#pref-weight-unit');
    await expect(weightUnitSelect).toBeVisible({ timeout: 5000 });
    const currentValue = await selectedValue(weightUnitSelect);
    const newValue = currentValue === 'kg' ? 'lb' : 'kg';
    await chooseOption(page, weightUnitSelect, newValue);
    await page.waitForTimeout(1500); // autosave debounce

    // Navigate to dashboard
    await page.goto(`${baseURL}/today`);
    await page.waitForURL(/\/today/);

    // Verify the weight field's label changed
    const expectedLabel = newValue === 'kg' ? 'Weight in kg' : 'Weight in lb';
    await page.getByTestId('weight-row').click();
    await expect(page.getByTestId('weight-sheet').getByLabel(expectedLabel)).toBeVisible({ timeout: 5000 });
    await page.keyboard.press('Escape');

    // Restore
    await page.goto(`${baseURL}/settings/tracking`);
    await page.waitForURL(/\/settings/);
    const restoreSelect = page.locator('#pref-weight-unit');
    await chooseOption(page, restoreSelect, currentValue);
    await page.waitForTimeout(1500);

    await ctx.close();
  });
});
