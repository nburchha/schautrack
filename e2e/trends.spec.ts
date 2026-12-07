import { test, expect } from '@playwright/test';
import { createIsolatedUser, loginUser, psql } from './fixtures/helpers';
import { openTab } from './fixtures/nav';

let user: { email: string; password: string; id: string };

test.describe('Trends tab', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('trends');
    psql(`INSERT INTO calorie_entries (user_id, entry_date, amount, entry_name) VALUES (${user.id}, CURRENT_DATE, 640, 'E2E trends meal')`);
    psql(`INSERT INTO calorie_entries (user_id, entry_date, amount, entry_name) VALUES (${user.id}, CURRENT_DATE - 1, 410, 'E2E trends yesterday')`);
  });

  test('shows calories and weight for the chosen range, and the way into goal and calendar', async ({ browser }) => {
    const { context, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    await openTab(page, 'trends');

    await expect(page.getByTestId('trends-page')).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('trends-calories')).toBeVisible();
    await expect(page.getByTestId('trends-weight')).toBeVisible();
    await expect(page.getByTestId('trends-row-goal')).toBeVisible();
    await expect(page.getByTestId('trends-row-calendar')).toBeVisible();

    // The range control is a radio group; switching it keeps the cards in place.
    const range = page.getByRole('radiogroup', { name: 'Time range' });
    await expect(range).toBeVisible();
    await range.getByRole('radio').last().click();
    await expect(range.getByRole('radio').last()).toBeChecked();
    await expect(page.getByTestId('trends-calories')).toBeVisible();

    await context.close();
  });

  test('the calendar opens a day on Today', async ({ browser }) => {
    const { context, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/trends/calendar');
    await expect(page.getByTestId('trends-calendar')).toBeVisible({ timeout: 15000 });

    // Today itself opens plain /today; any other day carries ?date=.
    const yesterday = new Date(Date.now() - 86_400_000).toLocaleDateString('en-CA', { timeZone: 'UTC' });
    await page.getByTestId(`calendar-day-${yesterday}`).click();
    await expect(page).toHaveURL(new RegExp(`/today\\?date=${yesterday}`));
    await expect(page.getByTestId('entry-row').filter({ hasText: 'E2E trends yesterday' })).toBeVisible({ timeout: 15000 });

    await context.close();
  });

  test('the goal page is reachable from Trends and backs out to it', async ({ browser }) => {
    const { context, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    await openTab(page, 'trends');
    await page.getByTestId('trends-row-goal').click();
    await expect(page.getByTestId('weight-goal-page')).toBeVisible({ timeout: 15000 });
    await expect(page).toHaveURL(/\/trends\/goal$/);

    await page.getByRole('link', { name: 'Back' }).or(page.getByRole('button', { name: 'Back' })).first().click();
    await expect(page).toHaveURL(/\/trends$/);

    await context.close();
  });
});
