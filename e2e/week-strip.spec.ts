import { test, expect } from '@playwright/test';
import { psql, createIsolatedUser, loginUser } from './fixtures/helpers';
import { addDirectEntry, entryRow } from './fixtures/today';

// The week strip and the month calendar are how a day is chosen on Today. They
// replace the old timeline dots and range presets (ranges live on Trends).

let user: { email: string; password: string; id: string };

const isoDay = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().split('T')[0];

test.describe('Week strip and calendar', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('week-strip');
    psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id}`);
  });

  test.afterAll(() => {
    if (user?.id) psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id}`);
  });

  test('shows seven days with today selected and the future disabled', async ({ browser }) => {
    const { context: ctx, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');

    await expect(page.getByTestId('week-strip')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('[data-testid^="week-day-"]')).toHaveCount(7);
    const today = page.locator('[data-testid^="week-day-"][aria-current="date"]');
    await expect(today).toHaveAttribute('aria-pressed', 'true');
    // Nothing after today can be picked, so the strip cannot move forward either.
    await expect(page.getByTestId('week-next')).toBeDisabled();
    await ctx.close();
  });

  test('today\'s ring fills once an entry is logged', async ({ browser }) => {
    const { context: ctx, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    const today = isoDay(0);
    const cell = page.getByTestId(`week-day-${today}`);
    await expect(cell).toBeVisible({ timeout: 15000 });
    await expect(cell).toHaveAttribute('data-total', '0');

    await addDirectEntry(page, { name: 'Strip test', kcal: 400 });
    await expect(page.getByText('Entry tracked')).toBeVisible({ timeout: 5000 });
    await expect(cell).toHaveAttribute('data-total', '400', { timeout: 15000 });

    psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id}`);
    await ctx.close();
  });

  test('picking a day shows its entries and retitles the page', async ({ browser }) => {
    const yesterday = isoDay(-1);
    psql(`INSERT INTO calorie_entries (user_id, entry_date, amount, entry_name) VALUES (${user.id}, '${yesterday}', 321, 'Yesterday snack')`);

    const { context: ctx, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    await expect(page.getByTestId('today-title')).toHaveText('Today', { timeout: 15000 });
    await expect(entryRow(page, 'Yesterday snack')).toHaveCount(0);

    // The strip is Monday-first: on a Monday, yesterday sits in the previous week.
    const yesterdayCell = page.getByTestId(`week-day-${yesterday}`);
    if ((await yesterdayCell.count()) === 0) await page.getByTestId('week-prev').click();
    await yesterdayCell.click();
    await expect(page.getByTestId('today-title')).toHaveText('Yesterday');
    await expect(entryRow(page, 'Yesterday snack')).toBeVisible({ timeout: 10000 });
    await ctx.close();
  });

  test('the calendar sheet opens any past day', async ({ browser }) => {
    const target = isoDay(-20);
    psql(`INSERT INTO calorie_entries (user_id, entry_date, amount, entry_name) VALUES (${user.id}, '${target}', 555, 'Long ago')`);

    const { context: ctx, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    await page.getByTestId('today-calendar').click();
    const calendar = page.getByTestId('month-calendar');
    await expect(calendar).toBeVisible({ timeout: 10000 });

    // Step back until the target day is on the grid (at most two months).
    for (let i = 0; i < 2 && !(await calendar.getByTestId(`calendar-day-${target}`).isVisible().catch(() => false)); i++) {
      await calendar.getByRole('button', { name: 'Previous month' }).click();
    }
    await calendar.getByTestId(`calendar-day-${target}`).click();

    await expect(calendar).toBeHidden({ timeout: 5000 });
    await expect(entryRow(page, 'Long ago')).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId(`week-day-${target}`)).toHaveAttribute('aria-pressed', 'true');
    await ctx.close();
  });

  test('?date= selects a day on load', async ({ browser }) => {
    const day = isoDay(-2);
    const { context: ctx, page } = await loginUser(browser, user.email, user.password);
    await page.goto(`/today?date=${day}`);
    await expect(page.getByTestId(`week-day-${day}`)).toHaveAttribute('aria-pressed', 'true', { timeout: 15000 });
    await ctx.close();
  });
});
