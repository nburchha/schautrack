import { test, expect } from '@playwright/test';
import { createIsolatedUser, psql } from './fixtures/helpers';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3001';
let user: { email: string; password: string; id: string };

// Settings tests modify user state (timezone, weight unit, macros) and must run serially
// to avoid races between parallel tests that all call savePreferences with different values.
test.describe.serial('Settings', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('settings');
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

  const settingsPage = async (browser: import('@playwright/test').Browser, path: string) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page, path);
    return { ctx, page };
  };

  test('settings root links to every page', async ({ browser }) => {
    const { ctx, page } = await settingsPage(browser, '/settings');
    for (const id of ['account', 'nutrition', 'body', 'favorites', 'linked', 'language', 'units', 'timezone', 'display', 'ai', 'data']) {
      await expect(page.getByTestId(`settings-row-${id}`)).toBeVisible({ timeout: 10000 });
    }
    await ctx.close();
  });

  test('nutrition goals page loads', async ({ browser }) => {
    const { ctx, page } = await settingsPage(browser, '/settings/nutrition');
    await expect(page.getByText('Nutrition Goals', { exact: true })).toBeVisible({ timeout: 15000 });
    await ctx.close();
  });

  test('weight unit saves when picked', async ({ browser }) => {
    const { ctx, page } = await settingsPage(browser, '/settings/units');
    await expect(page.getByTestId('unit-kg')).toBeVisible({ timeout: 10000 });
    const current = (await page.getByTestId('unit-kg').getAttribute('aria-checked')) === 'true' ? 'kg' : 'lb';
    const next = current === 'kg' ? 'lb' : 'kg';

    await page.getByTestId(`unit-${next}`).click();
    await expect(page.getByText('Saved', { exact: true })).toBeVisible({ timeout: 6000 });
    await expect.poll(() => psql(`SELECT weight_unit FROM users WHERE id = ${user.id}`), { timeout: 10000 }).toBe(next);

    await page.reload();
    await expect(page.getByTestId(`unit-${next}`)).toHaveAttribute('aria-checked', 'true', { timeout: 10000 });

    // Restore
    await page.getByTestId(`unit-${current}`).click();
    await expect.poll(() => psql(`SELECT weight_unit FROM users WHERE id = ${user.id}`), { timeout: 10000 }).toBe(current);
    await ctx.close();
  });

  test('change daily calorie goal persists after reload', async ({ browser }) => {
    const { ctx, page } = await settingsPage(browser, '/settings/nutrition');
    await expect(page.getByText('Nutrition Goals', { exact: true })).toBeVisible({ timeout: 10000 });

    // Calories is the first macro row so its goal input is first.
    const goalInput = page.getByPlaceholder('Goal').first();
    await expect(goalInput).toBeVisible({ timeout: 5000 });

    const originalValue = await goalInput.inputValue();
    const newGoal = originalValue === '2000' ? '1800' : '2000';

    await goalInput.click({ clickCount: 3 });
    await goalInput.fill(newGoal);
    await goalInput.blur();

    await expect(page.getByText('Saved', { exact: true })).toBeVisible({ timeout: 6000 });

    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByText('Nutrition Goals', { exact: true })).toBeVisible({ timeout: 10000 });
    await expect(page.getByPlaceholder('Goal').first()).toHaveValue(newGoal, { timeout: 5000 });

    // Restore
    const reloadedInput = page.getByPlaceholder('Goal').first();
    await reloadedInput.click({ clickCount: 3 });
    await reloadedInput.fill(originalValue || '0');
    await reloadedInput.blur();
    await page.waitForTimeout(1500);

    await ctx.close();
  });

  test('toggle notes disabled hides notes section on dashboard', async ({ browser }) => {
    const { ctx, page } = await settingsPage(browser, '/settings');
    const notes = page.getByTestId('settings-toggle-notes');
    await expect(notes).toBeVisible({ timeout: 10000 });
    if ((await notes.getAttribute('aria-checked')) !== 'true') {
      await notes.click();
      await expect(notes).toHaveAttribute('aria-checked', 'true', { timeout: 5000 });
    }

    // Disable notes
    await notes.click();
    await expect(notes).toHaveAttribute('aria-checked', 'false', { timeout: 5000 });

    // The note row is gone from Today.
    await page.goto(`${baseURL}/today`);
    await page.waitForURL(/\/today/);
    await expect(page.getByTestId('today-title')).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId('note-row')).toHaveCount(0);

    // Re-enable notes to restore state
    await page.goto(`${baseURL}/settings`);
    await page.getByTestId('settings-toggle-notes').click();
    await expect(page.getByTestId('settings-toggle-notes')).toHaveAttribute('aria-checked', 'true', { timeout: 5000 });

    await ctx.close();
  });

  test('change timezone preference autosaves', async ({ browser }) => {
    const { ctx, page } = await settingsPage(browser, '/settings/timezone');
    await expect(page.getByTestId('timezone-search')).toBeVisible({ timeout: 10000 });

    const originalTz = psql(`SELECT timezone FROM users WHERE id = ${user.id}`);
    const newTz = originalTz === 'America/New_York' ? 'Europe/London' : 'America/New_York';

    await page.getByTestId('timezone-search').fill(newTz.split('/')[1].replace('_', ' '));
    await page.getByTestId(`timezone-${newTz}`).click();
    await expect(page.getByText('Saved', { exact: true })).toBeVisible({ timeout: 6000 });

    await page.reload();
    await expect(page.getByTestId(`timezone-${newTz}`)).toHaveAttribute('aria-checked', 'true', { timeout: 10000 });

    // Restore original timezone
    await page.getByTestId(`timezone-${originalTz}`).click();
    await expect(page.getByText('Saved', { exact: true })).toBeVisible({ timeout: 6000 });

    await ctx.close();
  });

  test('no spurious Saved indicator on initial page load', async ({ browser }) => {
    const { ctx, page } = await settingsPage(browser, '/settings/nutrition');
    await expect(page.getByText('Nutrition Goals', { exact: true })).toBeVisible({ timeout: 15000 });
    // Without any user interaction, "Saved" must not appear within 2 seconds of load
    await expect(page.getByText('Saved', { exact: true })).not.toBeVisible({ timeout: 2000 });
    await ctx.close();
  });

  test('toggle todos disabled hides todos section on dashboard', async ({ browser }) => {
    const { ctx, page } = await settingsPage(browser, '/settings');
    const todos = page.getByTestId('settings-toggle-todos');
    await expect(todos).toBeVisible({ timeout: 10000 });
    if ((await todos.getAttribute('aria-checked')) !== 'true') {
      await todos.click();
      await expect(todos).toHaveAttribute('aria-checked', 'true', { timeout: 5000 });
    }
    // While on, the manager row is offered.
    await expect(page.getByTestId('settings-row-todos')).toBeVisible();

    await todos.click();
    await expect(todos).toHaveAttribute('aria-checked', 'false', { timeout: 5000 });
    await expect(page.getByTestId('settings-row-todos')).toHaveCount(0);

    // Today has no todos section any more.
    await page.goto(`${baseURL}/today`);
    await page.waitForURL(/\/today/);
    await expect(page.getByTestId('todos-section')).toHaveCount(0, { timeout: 5000 });
    await expect(page.getByTestId('todos-manage')).toHaveCount(0);

    // Re-enable todos
    await page.goto(`${baseURL}/settings`);
    await page.getByTestId('settings-toggle-todos').click();
    await expect(page.getByTestId('settings-toggle-todos')).toHaveAttribute('aria-checked', 'true', { timeout: 5000 });

    await ctx.close();
  });
});
