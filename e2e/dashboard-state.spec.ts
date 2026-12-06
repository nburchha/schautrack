import { test, expect } from './fixtures/auth';
import { login } from './fixtures/auth';
import { psql, createIsolatedUser, loginUser } from './fixtures/helpers';
import { selectDay } from './fixtures/today';

test.describe('Dashboard State', () => {
  test('calorie panel shows current total', async ({ page }) => {
    await login(page);

    // The Today panel's calorie header carries the eaten total as its primary number
    const eaten = page.getByTestId('today-eaten');
    await expect(eaten).toBeVisible({ timeout: 5000 });
    await expect(eaten).toHaveText(/\d/);
  });

  test('the title names the day and the week strip marks today', async ({ page }) => {
    await login(page);

    await expect(page.getByTestId('today-title')).toHaveText('Today', { timeout: 5000 });
    const today = page.locator('[data-testid^="week-day-"][aria-current="date"]');
    await expect(today).toBeVisible({ timeout: 5000 });
    await expect(today).toHaveAttribute('aria-pressed', 'true');
  });

  test('the week strip steps back a week and returns', async ({ page }) => {
    await login(page);

    const today = page.locator('[data-testid^="week-day-"][aria-current="date"]');
    await expect(today).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('week-next')).toBeDisabled();
    await page.getByTestId('week-prev').click();
    await expect(today).toHaveCount(0);
    await expect(page.getByTestId('week-next')).toBeEnabled();
    await page.getByTestId('week-next').click();
    await expect(today).toBeVisible();
  });

  test('Today panel shows the Tagesziel of an adjusted day with its reason and the Basisziel', async ({ browser }) => {
    const user = createIsolatedUser('dashboard-adjusted');
    psql(`UPDATE users SET
      macros_enabled = '{"calories": true, "protein": true, "carbs": true, "fat": true, "fiber": true, "sugar": false, "auto_calc_calories": false}',
      macro_goals = '{"calories": 2400, "protein": 150, "carbs": 300, "fat": 67, "fiber": 35, "sugar": 0, "calories_mode": "limit", "protein_mode": "target", "carbs_mode": "target", "fat_mode": "limit"}',
      daily_goal = 2400
      WHERE id = ${user.id}`);
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'UTC' });
    psql(`INSERT INTO goal_adjustments (user_id, goal_date, calories, protein, carbs, fat, fiber, reason)
          VALUES (${user.id}, '${today}', 3100, 150, 480, 67, 35, 'Lauf 25 km')`);
    psql(`INSERT INTO calorie_entries (user_id, entry_date, amount, protein_g, carbs_g, fat_g, fiber_g, entry_name)
          VALUES (${user.id}, '${today}', 1420, 92, 148, 41, 14, 'Breakfast and lunch')`);

    const { context: ctx, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    await page.waitForLoadState('domcontentloaded');

    await expect(page.getByTestId('today-eaten')).toHaveText('1,420', { timeout: 10000 });
    await expect(page.getByTestId('today-goal')).toHaveText('/ 3,100 kcal');
    await expect(page.getByTestId('today-remaining')).toHaveText('1,680 kcal left');
    await expect(page.getByTestId('today-adjusted')).toContainText('adjusted: Lauf 25 km');
    await expect(page.getByTestId('today-adjusted')).toContainText('Base 2,400');
    await expect(page.getByTestId('today-macro-protein')).toContainText('92 / 150 g');
    await expect(page.getByTestId('today-macro-carbs')).toContainText('148 / 480 g');
    await expect(page.getByTestId('today-macro-fat')).toContainText('41 / 67 g');
    await expect(page.getByTestId('today-fiber')).toContainText('14 / 35 g');

    // Another day has no adjustment: the Basisziel applies and there is no chip.
    const yesterday = new Date(Date.now() - 86400000).toLocaleDateString('en-CA', { timeZone: 'UTC' });
    await selectDay(page, yesterday);
    await expect(page.getByTestId('today-goal')).toHaveText('/ 2,400 kcal');
    await expect(page.getByTestId('today-adjusted')).toHaveCount(0);

    await ctx.close();
  });
});
