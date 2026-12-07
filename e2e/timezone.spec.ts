import { test, expect } from '@playwright/test';
import { psql, createIsolatedUser } from './fixtures/helpers';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3001';
let user: { email: string; password: string; id: string };

test.describe('Timezone Handling', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(() => {
    user = createIsolatedUser('timezone');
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

  test('change timezone in settings persists after reload', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page, '/settings/timezone');

    await expect(page.getByTestId('timezone-search')).toBeVisible({ timeout: 10000 });
    const originalTz = psql(`SELECT timezone FROM users WHERE id = ${user.id}`);
    const newTz = originalTz === 'America/New_York' ? 'Europe/Berlin' : 'America/New_York';

    // Search narrows the list; tapping a zone saves it.
    await page.getByTestId('timezone-search').fill(newTz.split('/')[1].replace('_', ' '));
    await page.getByTestId(`timezone-${newTz}`).click();
    await expect(page.getByTestId(`timezone-${newTz}`)).toHaveAttribute('aria-checked', 'true', { timeout: 5000 });
    await expect.poll(() => psql(`SELECT timezone FROM users WHERE id = ${user.id}`), { timeout: 10000 }).toBe(newTz);

    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByTestId(`timezone-${newTz}`)).toHaveAttribute('aria-checked', 'true', { timeout: 10000 });

    // Restore
    if (originalTz) {
      await page.getByTestId(`timezone-${originalTz}`).click();
    } else {
      // A fresh account has no stored zone (the client only reports one on some paths): nothing to tap back to.
      psql(`UPDATE users SET timezone = NULL WHERE id = ${user.id}`);
    }
    await expect.poll(() => psql(`SELECT timezone FROM users WHERE id = ${user.id}`), { timeout: 10000 }).toBe(originalTz);
    await ctx.close();
  });

  test('entry near midnight lands on correct date in user timezone', async ({ browser }) => {
    // Set timezone to UTC+12 (Pacific/Auckland)
    psql(`UPDATE users SET timezone = 'Pacific/Auckland' WHERE id = ${user.id}`);

    // Use a recent date so the dashboard's 30d range still includes it.
    // (Hardcoding caused the test to start failing once the calendar moved
    // past the date.) UTC 11:00 = 23:00 NZST on the same day, so the
    // entry's NZ date matches entry_date.
    const today = new Date();
    today.setUTCDate(today.getUTCDate() - 5);
    const entryDate = today.toISOString().slice(0, 10);
    psql(`INSERT INTO calorie_entries (user_id, entry_date, entry_name, amount, created_at)
          VALUES (${user.id}, '${entryDate}', 'NZ Timezone Test', 100, '${entryDate} 11:00:00+00')`);

    try {
      const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
      const page = await ctx.newPage();
      await loginAndGo(page);

      // Open the entry's day (five days back, which may be in last week's strip).
      await page.goto(`/today?date=${entryDate}`);
      await expect(page.getByText('NZ Timezone Test')).toBeVisible({ timeout: 10000 });

      // Verify it does NOT appear on the next day
      const next = new Date(entryDate);
      next.setUTCDate(next.getUTCDate() + 1);
      const nextDay = next.toISOString().slice(0, 10);
      await page.goto(`/today?date=${nextDay}`);
      await expect(page.getByTestId('week-strip')).toBeVisible({ timeout: 10000 });
      await expect(page.getByText('NZ Timezone Test')).not.toBeVisible({ timeout: 3000 });

      await ctx.close();
    } finally {
      psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id} AND entry_name = 'NZ Timezone Test'`);
      psql(`UPDATE users SET timezone = 'UTC' WHERE id = ${user.id}`);
    }
  });

  test('entries display time in viewer timezone', async ({ browser }) => {
    // Set timezone to America/Los_Angeles (PDT = UTC-7)
    psql(`UPDATE users SET timezone = 'America/Los_Angeles' WHERE id = ${user.id}`);

    // Pick a recent date so the dashboard's 30d range still includes it.
    // UTC 20:00 = 13:00 PDT on the same day.
    const today = new Date();
    today.setUTCDate(today.getUTCDate() - 5);
    const entryDate = today.toISOString().slice(0, 10);
    psql(`INSERT INTO calorie_entries (user_id, entry_date, entry_name, amount, created_at)
          VALUES (${user.id}, '${entryDate}', 'LA Time Test', 200, '${entryDate} 20:00:00+00')`);

    try {
      const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
      const page = await ctx.newPage();
      await loginAndGo(page);

      await page.goto(`/today?date=${entryDate}`);
      const row = page.getByTestId('entry-row').filter({ hasText: 'LA Time Test' });
      await expect(row).toBeVisible({ timeout: 10000 });
      await row.click();

      // The entry page shows the time of day in the viewer's zone.
      // UTC 20:00 → PDT 13:00. Accept 10:xx to 19:xx (accounts for DST variance)
      await expect(page.getByTestId('meal-time-input')).toHaveValue(/^1[0-9]:\d{2}$/, { timeout: 10000 });

      await ctx.close();
    } finally {
      psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id} AND entry_name = 'LA Time Test'`);
      psql(`UPDATE users SET timezone = 'UTC' WHERE id = ${user.id}`);
    }
  });
});
