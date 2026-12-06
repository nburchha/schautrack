import { test, expect } from '@playwright/test';
import { createIsolatedUser, psql } from './fixtures/helpers';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3001';
let user: { email: string; password: string; id: string };

// These tests mutate the user's persisted language preference and share one
// user, so they must run serially.
test.describe.serial('Language selector + autodetect', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('language');
    // createIsolatedUser() resets entries/features but not users.language, and
    // this spec *persists* a language. Without clearing it the first test would
    // inherit whatever a previous run left behind (e.g. 'de' from an aborted
    // run) and never start from the "Automatic -> en" baseline it asserts.
    psql(`UPDATE users SET language = NULL WHERE id = ${user.id}`);
  });

  // Log in (default en context) and land on /settings.
  async function loginAndGoToSettings(page: import('@playwright/test').Page) {
    await page.goto(`${baseURL}/login`);
    await page.waitForLoadState('domcontentloaded');
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill(user.password);
    await page.getByRole('button', { name: 'Log In' }).click();
    await page.waitForURL(/\/today/, { timeout: 15000 });
    await page.goto(`${baseURL}/settings/language`);
    await page.waitForLoadState('domcontentloaded');
  }

  const option = (page: import('@playwright/test').Page, code: string) => page.getByTestId(`language-${code}`);

  const htmlLang = (page: import('@playwright/test').Page) =>
    page.evaluate(() => document.documentElement.lang);

  test('explicit language switches the UI live, syncs <html lang>, and persists', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGoToSettings(page);

    await expect(option(page, 'auto')).toBeVisible({ timeout: 10000 });
    // Starts English (Automatic -> en browser).
    await expect(option(page, 'auto')).toHaveAttribute('aria-checked', 'true');
    await expect(option(page, 'auto')).toContainText('Automatic');

    // Switch to German — labels and <html lang> update live.
    await option(page, 'de').click();
    await expect(option(page, 'auto')).toContainText('Automatisch');
    await expect.poll(() => htmlLang(page)).toBe('de');
    await expect(option(page, 'de')).toHaveAttribute('aria-checked', 'true', { timeout: 10000 });

    // The choice is saved when tapped; reload to prove it.
    await page.waitForTimeout(500);
    await page.reload();
    await page.waitForLoadState('domcontentloaded');

    // Persisted: comes back in German after reload.
    await expect.poll(() => htmlLang(page), { timeout: 10000 }).toBe('de');
    await expect(option(page, 'de')).toHaveAttribute('aria-checked', 'true', { timeout: 10000 });

    await ctx.close();
  });

  test('Automatic reverts to the browser language', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGoToSettings(page);

    await expect(option(page, 'auto')).toBeVisible({ timeout: 10000 });
    // Persisted German from the previous test.
    await expect.poll(() => htmlLang(page), { timeout: 10000 }).toBe('de');

    // Choose Automatic — reverts to the (en) browser language.
    await option(page, 'auto').click();
    await expect.poll(() => htmlLang(page)).toBe('en');
    await expect(option(page, 'auto')).toContainText('Automatic');

    await ctx.close();
  });

  test('anonymous visitor gets browser autodetection (German context)', async ({ browser }) => {
    const ctx = await browser.newContext({
      storageState: { cookies: [], origins: [] },
      locale: 'de-DE',
    });
    const page = await ctx.newPage();
    // No login — the detector should pick de from the browser locale.
    await page.goto(`${baseURL}/login`);
    await page.waitForLoadState('domcontentloaded');
    await expect.poll(() => htmlLang(page), { timeout: 10000 }).toBe('de');

    await ctx.close();
  });
});
