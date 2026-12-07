import { test, expect } from '@playwright/test';
import { psql, createIsolatedUser, loginUser } from './fixtures/helpers';
import { addDirectEntry } from './fixtures/today';
import { expectNoWarningColors } from './fixtures/panel';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3001';
let user: { email: string; password: string; id: string };

test.describe.serial('Macro Threshold', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('macro-threshold');
    // Set calorie goal to 1000, threshold to 10%, disable all macros except calories
    // so the dot status is determined only by calorie intake vs goal
    psql(`UPDATE users SET
      daily_goal = 1000,
      macro_goals = '{"calories": 1000, "protein": 0, "carbs": 0, "fat": 0, "fiber": 0, "sugar": 0, "calories_mode": "limit", "protein_mode": "limit", "carbs_mode": "limit", "fat_mode": "limit"}',
      macros_enabled = '{"calories": true, "protein": false, "carbs": false, "fat": false, "fiber": false, "sugar": false, "auto_calc_calories": false}',
      goal_threshold = 10
      WHERE id = ${user.id}`);
  });

  test.afterAll(() => {
    psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id}`);
  });

  test('over threshold turns the week-strip ring red (data-over)', async ({ browser }) => {
    psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id}`);

    const { context: ctx, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    await page.waitForLoadState('domcontentloaded');

    const today = new Date().toISOString().split('T')[0];
    const todayCell = page.getByTestId(`week-day-${today}`);
    await expect(todayCell).toBeVisible({ timeout: 15000 });
    await expect(todayCell).not.toHaveAttribute('data-over', 'true');

    // Track 1150 kcal: over_threshold because 150*100 > 1000*10 (15000 > 10000)
    await addDirectEntry(page, { name: 'Big meal', kcal: 1150 });
    await expect(page.getByText('Entry tracked')).toBeVisible({ timeout: 5000 });

    // The SSE echo (or the local refetch) flips the cell; reload once if it was missed.
    const flipped = await expect(todayCell).toHaveAttribute('data-over', 'true', { timeout: 8000 }).then(() => true, () => false);
    if (!flipped) {
      await page.reload();
      await page.waitForLoadState('domcontentloaded');
    }
    await expect(page.getByTestId(`week-day-${today}`)).toHaveAttribute('data-over', 'true', { timeout: 10000 });

    await ctx.close();
  });

  test('over goal but within threshold is not marked over', async ({ browser }) => {
    psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id}`);

    const { context: ctx, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    await page.waitForLoadState('domcontentloaded');

    const today = new Date().toISOString().split('T')[0];
    const todayCell = page.getByTestId(`week-day-${today}`);
    await expect(todayCell).toBeVisible({ timeout: 15000 });

    // Track 1050 kcal: over=50, 50*100=5000, 1000*10=10000 → 5000 < 10000 → over the goal, not the threshold
    await addDirectEntry(page, { name: 'Moderate meal', kcal: 1050 });
    await expect(page.getByText('Entry tracked')).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('today-eaten')).toContainText('1,050', { timeout: 10000 });

    await expect(todayCell).not.toHaveAttribute('data-over', 'true');

    await ctx.close();
  });

  test('protein over its target shows the numbers without a destructive colour', async ({ browser }) => {
    // Enable protein in target mode for this test (protein goal=150, user will track 200)
    psql(`UPDATE users SET
      macros_enabled = '{"calories": true, "protein": true, "carbs": false, "fat": false, "fiber": false, "sugar": false, "auto_calc_calories": false}',
      macro_goals = '{"calories": 2000, "protein": 150, "carbs": 0, "fat": 0, "fiber": 0, "sugar": 0, "calories_mode": "limit", "protein_mode": "target", "carbs_mode": "limit", "fat_mode": "limit"}'
      WHERE id = ${user.id}`);
    psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id}`);

    const { context: ctx, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    await page.waitForLoadState('domcontentloaded');

    // Protein is enabled above, so the macro input must be there
    await addDirectEntry(page, { name: 'High protein', kcal: 500, macros: { protein: 200 } });
    await expect(page.getByText('Entry tracked')).toBeVisible({ timeout: 5000 });

    // The Today panel shows "eaten / goal g" per macro and no status colour:
    // 200 g against a 150 g target is not painted red.
    await expect(page.getByTestId('today-macro-protein')).toHaveText(/200 \/ 150 g/, { timeout: 10000 });
    await expectNoWarningColors(page.getByRole('region', { name: 'Daily nutrition' }));

    await ctx.close();
  });
});
