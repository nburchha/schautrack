import { test, expect } from '@playwright/test';
import { createIsolatedUser, psql } from './fixtures/helpers';
import { logWeight } from './fixtures/today';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3001';
let user: { email: string; password: string; id: string };

// Both fields live in the weight sheet, opened from the Today weight row.
const bodyFatLabel = 'Body fat percentage';

async function openWeightSheet(page: import('@playwright/test').Page) {
  await page.getByTestId('weight-row').click();
  const sheet = page.getByTestId('weight-sheet');
  await expect(sheet).toBeVisible({ timeout: 10000 });
  return sheet;
}

test.describe.serial('Body Fat Tracking', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('bodyfat');
    // The field is opt-in. The first test drives the toggle through the UI;
    // the rest start from it already on, so they cover the tracking flow
    // instead of re-testing the setting.
    psql(`UPDATE users SET body_fat_enabled = true WHERE id = ${user.id}`);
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

  test('the settings toggle governs whether the field appears', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    psql(`UPDATE users SET body_fat_enabled = false WHERE id = ${user.id}`);
    await loginAndGo(page);

    let sheet = await openWeightSheet(page);
    await expect(sheet.getByLabel(bodyFatLabel)).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();

    await page.goto(`${baseURL}/settings`);
    await page.waitForURL(/\/settings/);
    const toggle = page.getByTestId('settings-toggle-body-fat');
    await expect(toggle).toHaveAttribute('aria-checked', 'false', { timeout: 10000 });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true', { timeout: 5000 });
    // The switch flips at once; wait for the server to have it before leaving
    // the page, or the navigation can cancel the save.
    await expect.poll(() => psql(`SELECT body_fat_enabled FROM users WHERE id = ${user.id}`).trim(), { timeout: 10000 }).toBe('t');

    await page.goto(`${baseURL}/today`);
    sheet = await openWeightSheet(page);
    await expect(sheet.getByLabel(bodyFatLabel)).toHaveCount(1, { timeout: 10000 });

    await ctx.close();
  });

  test('body fat is disabled until the day has a weight', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    // With no weight on the day (and none to pre-fill) there is nothing for a
    // body fat to attach to, so accepting one would silently write a stale weight.
    const sheet = await openWeightSheet(page);
    const bodyFat = sheet.getByLabel(bodyFatLabel);
    await expect(bodyFat).toBeDisabled({ timeout: 10000 });

    await sheet.getByLabel(/Weight in/).fill('80');
    await expect(bodyFat).toBeEnabled({ timeout: 5000 });
    await sheet.getByTestId('weight-save').click();
    await expect(page.getByText('Weight tracked')).toBeVisible({ timeout: 5000 });
    await expect(sheet).toBeHidden({ timeout: 5000 });

    await ctx.close();
  });

  test('track, persist and clear a body-fat reading', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    await expect(page.getByTestId('weight-value')).toContainText('80', { timeout: 10000 });
    let sheet = await openWeightSheet(page);
    await expect(sheet.getByLabel(bodyFatLabel)).toBeEnabled({ timeout: 10000 });
    await sheet.getByLabel(bodyFatLabel).fill('24.3');
    await sheet.getByTestId('weight-save').click();
    await expect(page.getByText('Weight tracked')).toBeVisible({ timeout: 5000 });

    // Reload rather than trusting the in-memory value — this is the assertion
    // that it reached the database.
    await page.reload();
    await expect(page.getByTestId('bodyfat-value')).toContainText('24.3', { timeout: 10000 });

    // A weight-only save must not wipe the reading: the upsert leaves body fat
    // alone unless the request explicitly carries the field.
    await logWeight(page, '79.5');
    await page.reload();
    await expect(page.getByTestId('weight-value')).toContainText('79.5', { timeout: 10000 });
    await expect(page.getByTestId('bodyfat-value')).toContainText('24.3', { timeout: 10000 });

    // Emptying the field clears the column rather than being ignored.
    sheet = await openWeightSheet(page);
    await sheet.getByLabel(bodyFatLabel).fill('');
    await sheet.getByTestId('weight-save').click();
    await expect(sheet).toBeHidden({ timeout: 5000 });
    await page.reload();
    await expect(page.getByTestId('weight-value')).toContainText('79.5', { timeout: 10000 });
    await expect(page.getByTestId('bodyfat-value')).toHaveCount(0);

    await ctx.close();
  });

  test('plan shows composition derived from the reading', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    const sheet = await openWeightSheet(page);
    await sheet.getByLabel(bodyFatLabel).fill('25');
    await sheet.getByTestId('weight-save').click();
    await expect(page.getByText('Weight tracked')).toBeVisible({ timeout: 5000 });

    await page.goto(`${baseURL}/trends/goal`);
    await page.waitForURL(/\/trends\/goal/);

    await expect(page.getByText('Body Fat', { exact: true })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('25.0')).toBeVisible({ timeout: 5000 });
    // 79.5 kg at 25% -> 59.6 lean / 19.9 fat (rounded to one decimal server-side).
    await expect(page.getByText('59.6 kg lean · 19.9 kg fat')).toBeVisible({ timeout: 5000 });

    await ctx.close();
  });
});
