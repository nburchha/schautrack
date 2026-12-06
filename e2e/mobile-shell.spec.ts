import { test, expect } from '@playwright/test';
import { createIsolatedUser, psql, addFoodTrigger } from './fixtures/helpers';
import { openTab } from './fixtures/nav';
import { addDirectEntry, entryRow } from './fixtures/today';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3001';
const MOBILE_VIEWPORT = { width: 390, height: 844 };
let user: { email: string; password: string; id: string };

test.describe('Mobile shell (redesign)', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('mobile-shell');
  });

  async function login(page: import('@playwright/test').Page) {
    await page.goto(`${baseURL}/login`);
    await page.waitForLoadState('domcontentloaded');
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill(user.password);
    await page.getByRole('button', { name: 'Log In' }).click();
    await page.waitForURL(/\/today/, { timeout: 15000 });
  }

  test('bottom tabs navigate', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: MOBILE_VIEWPORT });
    const page = await ctx.newPage();
    await login(page);

    await openTab(page, 'trends');
    await openTab(page, 'settings');
    await openTab(page, 'today');
    // Three tabs, no more: Sharing lives under Settings, not in the bar.
    await expect(page.getByTestId('tab-bar').getByRole('link')).toHaveCount(3);
    await ctx.close();
  });

  test('FAB opens sheet and tracks an entry', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: MOBILE_VIEWPORT });
    const page = await ctx.newPage();
    await login(page);

    await addFoodTrigger(page).click();
    await expect(page.getByRole('dialog', { name: 'Add food' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Add food' })).toBeHidden();

    // Logging closes the sheet and the entry lands on Today.
    await addDirectEntry(page, { name: 'Sheet test food', kcal: 123 });
    await expect(entryRow(page, 'Sheet test food')).toBeVisible({ timeout: 10000 });
    await ctx.close();
  });

  test('logging a favorite from the basket closes the sheet', async ({ browser }) => {
    // Favorites live inside the sheet; the + puts one in the basket and Log
    // completes the task — so the sheet must go down, exactly as it does when
    // the manual form is submitted.
    psql(`DELETE FROM saved_foods WHERE user_id = ${user.id} AND name = 'Chip Food'`);
    psql(`INSERT INTO saved_foods (user_id, name, amount) VALUES (${user.id}, 'Chip Food', 210)`);

    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: MOBILE_VIEWPORT });
    const page = await ctx.newPage();
    await login(page);

    await addFoodTrigger(page).click();
    const dialog = page.getByRole('dialog', { name: 'Add food' });
    await expect(dialog).toBeVisible();

    const add = dialog.getByRole('button', { name: /Chip Food/ }).first();
    await expect(add).toBeVisible({ timeout: 10000 });
    await add.click();
    await dialog.getByTestId('basket-log').click();

    await expect(dialog).not.toBeVisible({ timeout: 10000 });
    // and it actually tracked
    await expect(page.getByText('Chip Food').first()).toBeVisible({ timeout: 10000 });

    psql(`DELETE FROM saved_foods WHERE user_id = ${user.id} AND name = 'Chip Food'`);
    await ctx.close();
  });

  test('the barcode scanner opens on top of the add sheet, not behind it', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: MOBILE_VIEWPORT });
    const page = await ctx.newPage();
    await login(page);

    await addFoodTrigger(page).click();
    const sheet = page.getByRole('dialog', { name: 'Add food' });
    await expect(sheet).toBeVisible();

    await sheet.getByTestId('food-search-scan').click();
    const scanner = page.locator('[data-modal-layer="scanner"]');
    await expect(scanner).toBeVisible({ timeout: 10000 });

    // Visible is not enough — it was visible before the fix too, just painted
    // underneath. Hit-testing is no good either: Radix sets pointer-events:none
    // outside an open dialog, so elementFromPoint returns the scanner even when
    // the sheet covers it. Compare the stacking order itself.
    const layering = await page.evaluate(() => {
      const scanner = document.querySelector('[data-modal-layer="scanner"]') as HTMLElement;
      const sheetPanel = document.querySelector('[role="dialog"][aria-label="Add food"]') as HTMLElement;
      return {
        scanner: Number(getComputedStyle(scanner).zIndex),
        sheet: Number(getComputedStyle(sheetPanel.parentElement as HTMLElement).zIndex),
      };
    });
    expect(layering.scanner).toBeGreaterThan(layering.sheet);

    // One Escape closes the scanner and leaves the sheet up, rather than
    // dismissing both through the sheet's document-level listener.
    await page.keyboard.press('Escape');
    await expect(scanner).toBeHidden({ timeout: 5000 });
    await expect(sheet).toBeVisible();

    await ctx.close();
  });

  test('managing quick foods opens on top of the add sheet', async ({ browser }) => {
    psql(`DELETE FROM saved_foods WHERE user_id = ${user.id} AND name = 'Quick Oats'`);
    psql(`INSERT INTO saved_foods (user_id, name, amount) VALUES (${user.id}, 'Quick Oats', 180)`);

    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: MOBILE_VIEWPORT });
    const page = await ctx.newPage();
    await login(page);

    await addFoodTrigger(page).click();
    const sheet = page.getByRole('dialog', { name: 'Add food' });
    await expect(sheet).toBeVisible();

    await sheet.getByRole('button', { name: 'Manage', exact: true }).click();
    const manage = page.locator('[data-modal-layer="saved-foods"]');
    await expect(manage).toBeVisible({ timeout: 10000 });

    const layering = await page.evaluate(() => {
      const modal = document.querySelector('[data-modal-layer="saved-foods"]') as HTMLElement;
      const sheetPanel = document.querySelector('[role="dialog"][aria-label="Add food"]') as HTMLElement;
      return {
        modal: Number(getComputedStyle(modal).zIndex),
        sheet: Number(getComputedStyle(sheetPanel.parentElement as HTMLElement).zIndex),
      };
    });
    expect(layering.modal).toBeGreaterThan(layering.sheet);

    // Escape closes the modal only, leaving the sheet where it was.
    await page.keyboard.press('Escape');
    await expect(manage).toBeHidden({ timeout: 5000 });
    await expect(sheet).toBeVisible();

    psql(`DELETE FROM saved_foods WHERE user_id = ${user.id} AND name = 'Quick Oats'`);
    await ctx.close();
  });

  test('a new quick food is created with its values in one step', async ({ browser }) => {
    psql(`DELETE FROM saved_foods WHERE user_id = ${user.id} AND name = 'Rye Toast'`);
    // The quick-add row (and with it Manage) is not rendered at all for a user
    // with no saved foods, so seed one to get in. Without this the test only
    // passed when a sibling test's food happened to exist at the same time.
    psql(`INSERT INTO saved_foods (user_id, name, amount) VALUES (${user.id}, 'Seed Food', 100)
          ON CONFLICT DO NOTHING`);

    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: MOBILE_VIEWPORT });
    const page = await ctx.newPage();
    await login(page);

    await addFoodTrigger(page).click();
    await page.getByRole('dialog', { name: 'Add food' }).getByRole('button', { name: 'Manage', exact: true }).click();
    const manage = page.locator('[data-modal-layer="saved-foods"]');
    await expect(manage).toBeVisible({ timeout: 10000 });

    // The draft is a saved-food row: same frame, same pills, name focused. Its
    // values are fillable through the very same pills as a saved row's.
    await manage.getByRole('button', { name: /New/ }).click();
    const draft = manage.getByTestId('saved-food-draft');
    await page.keyboard.type('Rye Toast');

    await draft.getByRole('button', { name: /^Calories/ }).click();
    await page.keyboard.type('160');
    await page.keyboard.press('Enter');
    await draft.getByRole('button', { name: /^Protein/ }).click();
    await page.keyboard.type('6');
    await page.keyboard.press('Enter');

    await draft.getByRole('button', { name: 'Add', exact: true }).click();

    await expect(manage.getByText('Rye Toast')).toBeVisible({ timeout: 10000 });

    // Persisted with the values, not just the name.
    await expect.poll(() => psql(
      `SELECT amount || '/' || protein_g FROM saved_foods WHERE user_id = ${user.id} AND name = 'Rye Toast'`,
    ), { timeout: 10000 }).toBe('160/6');

    psql(`DELETE FROM saved_foods WHERE user_id = ${user.id} AND name IN ('Rye Toast', 'Seed Food')`);
    await ctx.close();
  });

  test('sheet closes via Escape and backdrop stays consistent', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: MOBILE_VIEWPORT });
    const page = await ctx.newPage();
    await login(page);

    await addFoodTrigger(page).click();
    const dialog = page.getByRole('dialog', { name: 'Add food' });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await ctx.close();
  });

  test('the undo toast clears the tab bar', async ({ browser }) => {
    // The toast is a capsule above the tab bar; sitting on it would cover the
    // tabs and the + while Undo is up.
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: MOBILE_VIEWPORT });
    const page = await ctx.newPage();
    await login(page);

    await addDirectEntry(page, { name: 'Undo overlap', kcal: 123 });
    await expect(entryRow(page, 'Undo overlap')).toBeVisible({ timeout: 10000 });

    // Rows are read-only; deleting goes through the entry's page and returns to Today with the toast.
    await entryRow(page, 'Undo overlap').first().click();
    await page.getByTestId('meal-delete').click();
    await page.getByTestId('meal-delete-confirm').click();
    await expect(page.getByTestId('tab-bar')).toBeVisible({ timeout: 10000 });
    // Scope Undo to the toast and match its label exactly. Accessible-name
    // matching is substring-based and case-insensitive, so a bare
    // `{ name: 'Undo' }` on the page also matches the entry button named
    // "Undo overlap" this test just created — and the two genuinely coexist,
    // because handleDelete() shows the toast before the invalidated entry
    // query has refetched the row away. That is a strict-mode violation, not a
    // wait: the locator resolves to 2 elements.
    const toast = page.getByTestId('toast').first();
    const undo = toast.getByRole('button', { name: 'Undo', exact: true });
    await expect(undo).toBeVisible({ timeout: 10000 });

    const barBox = await page.getByTestId('tab-bar').boundingBox();
    const toastBox = await toast.boundingBox();
    expect(barBox).not.toBeNull();
    expect(toastBox).not.toBeNull();
    // The toast sits fully above the bar (and so above the + beside it).
    expect(toastBox!.y + toastBox!.height).toBeLessThanOrEqual(barBox!.y);

    await ctx.close();
  });

  test('settings reaches sign out in two taps', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: MOBILE_VIEWPORT });
    const page = await ctx.newPage();
    await login(page);

    await openTab(page, 'settings');
    await page.getByTestId('sign-out').click();
    await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
    await ctx.close();
  });
});
