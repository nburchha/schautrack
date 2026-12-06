import { test, expect } from '@playwright/test';
import { createIsolatedUser, psql, addFoodTrigger } from './fixtures/helpers';
import { openTab } from './fixtures/nav';

// At lg and above the shell is a sidebar (three tabs + Add food) instead of the
// floating tab bar. There is one add flow at every width: the form is reachable
// only through the Add control, and the toast has to stay tappable.
const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3001';
const DESKTOP_VIEWPORT = { width: 1440, height: 900 };
let user: { email: string; password: string; id: string };

test.describe('Desktop shell', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('desktop-shell');
    // The quick-add row renders nothing for a user with no saved foods, so seed
    // one — the point of the first test is that the row rides in the sheet.
    psql(`INSERT INTO saved_foods (user_id, name, amount) VALUES (${user.id}, 'Desk Oats', 190)`);
  });

  test.afterAll(() => {
    psql(`DELETE FROM saved_foods WHERE user_id = ${user.id}`);
  });

  async function login(page: import('@playwright/test').Page) {
    await page.goto(`${baseURL}/login`);
    await page.waitForLoadState('domcontentloaded');
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill(user.password);
    await page.getByRole('button', { name: 'Log In' }).click();
    await page.waitForURL(/\/today/, { timeout: 15000 });
  }

  test('the sidebar replaces the tab bar', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: DESKTOP_VIEWPORT });
    const page = await ctx.newPage();
    await login(page);

    await expect(page.getByTestId('sidebar')).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('tab-bar')).toBeHidden();
    await expect(page.getByTestId('sidebar-today')).toHaveAttribute('aria-current', 'page');
    await openTab(page, 'trends');
    await expect(page.getByTestId('sidebar-trends')).toHaveAttribute('aria-current', 'page');
    await ctx.close();
  });

  test('the entry form is behind the Add control, not inline on the page', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: DESKTOP_VIEWPORT });
    const page = await ctx.newPage();
    await login(page);

    const fab = addFoodTrigger(page);
    await expect(fab).toBeVisible({ timeout: 15000 });
    // Nothing of the form is on the page until the sheet is opened.
    await expect(page.locator('input[placeholder="Breakfast, snack..."]')).toHaveCount(0);

    await fab.click();
    const dialog = page.getByRole('dialog', { name: 'Add food' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('input[placeholder="Breakfast, snack..."]')).toBeVisible();
    // Quick add rides along in the sheet, same as on mobile.
    await expect(dialog.getByTestId('saved-foods-row')).toBeVisible();
    await expect(dialog.getByRole('button', { name: /Desk Oats/ })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await ctx.close();
  });

  test('the Add control opens the sheet and tracks an entry', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: DESKTOP_VIEWPORT });
    const page = await ctx.newPage();
    await login(page);

    await addFoodTrigger(page).click();
    const dialog = page.getByRole('dialog', { name: 'Add food' });
    await expect(dialog).toBeVisible();

    await dialog.locator('input[placeholder="Breakfast, snack..."]').fill('Desktop sheet food');
    await dialog.locator('input[inputmode="tel"]').first().fill('321');
    await dialog.getByRole('button', { name: 'Track' }).click();

    // Tracking closes the sheet and the entry lands in the list without a reload.
    await expect(dialog).not.toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Desktop sheet food')).toBeVisible({ timeout: 10000 });

    psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id}`);
    await ctx.close();
  });

  test('the undo toast offers Undo and puts the entry back', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: DESKTOP_VIEWPORT });
    const page = await ctx.newPage();
    await login(page);

    await addFoodTrigger(page).click();
    const dialog = page.getByRole('dialog', { name: 'Add food' });
    await dialog.locator('input[placeholder="Breakfast, snack..."]').fill('Desktop undo');
    await dialog.locator('input[inputmode="tel"]').first().fill('123');
    await dialog.getByRole('button', { name: 'Track' }).click();
    await expect(page.getByText('Desktop undo')).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: 'Delete entry' }).first().click();
    // Scope Undo to the toast and match its label exactly: a bare
    // `{ name: 'Undo' }` also matches the entry button named "Desktop undo".
    const toast = page.getByTestId('toast').first();
    const undo = toast.getByRole('button', { name: 'Undo', exact: true });
    await expect(undo).toBeVisible({ timeout: 10000 });
    await undo.click();
    await expect(page.getByText('Desktop undo')).toBeVisible({ timeout: 10000 });

    psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id}`);
    await ctx.close();
  });
});
