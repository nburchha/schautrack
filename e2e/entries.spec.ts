import { test, expect } from '@playwright/test';
import { psql, createIsolatedUser, loginUser } from './fixtures/helpers';
import { addDirectEntry, deleteEntry, entryRow } from './fixtures/today';

let user: { email: string; password: string; id: string };

test.describe('Entry Tracking', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('entries');
  });

  test('create and delete a calorie entry', async ({ browser }) => {
    const { context: ctx, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    await page.waitForLoadState('domcontentloaded');

    await addDirectEntry(page, { name: 'Test meal', kcal: 500 });
    await expect(entryRow(page, 'Test meal')).toBeVisible({ timeout: 5000 });

    await deleteEntry(page, 'Test meal');
    await expect(entryRow(page, 'Test meal')).toHaveCount(0, { timeout: 5000 });
    await ctx.close();
  });

  test('math expressions evaluate correctly', async ({ browser }) => {
    const { context: ctx, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    await page.waitForLoadState('domcontentloaded');

    await addDirectEntry(page, { name: 'Math test meal', kcal: '200+150' });
    await expect(page.getByText('Entry tracked')).toBeVisible({ timeout: 5000 });
    const row = entryRow(page, 'Math test meal');
    await expect(row).toBeVisible({ timeout: 5000 });
    await expect(row).toContainText('350');

    await deleteEntry(page, 'Math test meal');
    await ctx.close();
  });

  test('daily total updates after adding entry', async ({ browser }) => {
    const { context: ctx, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    await page.waitForLoadState('domcontentloaded');

    await addDirectEntry(page, { name: 'Total test', kcal: 500 });
    await expect(page.getByText('Entry tracked')).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('today-eaten')).toContainText('500', { timeout: 5000 });

    await deleteEntry(page, 'Total test');
    await ctx.close();
  });

  test('week-strip dot reflects goal progress', async ({ browser }) => {
    const { context: ctx, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    await page.waitForLoadState('domcontentloaded');
    const today = new Date().toISOString().split('T')[0];

    // Wait for the strip to render (ensures SSE is connected)
    const todayCell = page.getByTestId(`week-day-${today}`);
    await expect(todayCell).toBeVisible({ timeout: 10000 });

    await addDirectEntry(page, { name: 'Over Goal', kcal: 2500 });
    await expect(page.getByText('Entry tracked')).toBeVisible({ timeout: 5000 });

    // The cell's ring turns red (data-over) once the day passes the goal threshold.
    await expect(todayCell).toHaveAttribute('data-over', 'true', { timeout: 15000 });

    psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id}`);
    await ctx.close();
  });

  test('an entry can be logged for another day', async ({ browser }) => {
    const { context: ctx, page } = await loginUser(browser, user.email, user.password);
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    await page.goto(`/today?date=${yesterday}`);
    await expect(page.getByTestId(`week-day-${yesterday}`)).toBeVisible({ timeout: 10000 });

    // The Add sheet logs onto the day you are looking at.
    await addDirectEntry(page, { name: 'Yesterday entry', kcal: 111 });
    await expect(page.getByText('Entry tracked')).toBeVisible({ timeout: 5000 });
    await expect(entryRow(page, 'Yesterday entry')).toBeVisible({ timeout: 5000 });

    await expect.poll(() => psql(
      `SELECT entry_date::text FROM calorie_entries WHERE user_id = ${user.id} AND entry_name = 'Yesterday entry'`,
    ), { timeout: 10000 }).toBe(yesterday);

    psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id}`);
    await ctx.close();
  });
});
