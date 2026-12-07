import { test, expect } from '@playwright/test';
import { psql, createIsolatedUser, loginUser, openAddFood, openManualEntry } from './fixtures/helpers';

// Tracking from the catalog: search foods inside the Add sheet, build a
// basket from them with grams, pick when it was eaten, and undo a delete that
// carried components. Foods are seeded as the user's own under made-up names,
// so the spec neither depends on the BLS import nor changes when it has been run.

const TODAY = new Date().toLocaleDateString('en-CA', { timeZone: 'UTC' });
const PAST = '2026-01-15';

let user: { email: string; password: string; id: string };

function seedFood(name: string, kcal: number, protein: number): void {
  psql(
    `INSERT INTO foods (user_id, source, name, kcal_100g, protein_100g) VALUES (${user.id}, 'own', :'name', ${kcal}, ${protein})`,
    { name },
  );
}

async function pickFood(page: import('@playwright/test').Page, query: string, grams: string) {
  const NAMES: Record<string, string> = { ZyxFlocken: 'Zyx Flocken Zart', Qjkbanane: 'Qjk banane roh' };
  const input = page.getByTestId('food-search-input');
  await expect(input).toBeVisible();
  await input.fill(query);
  // Results of the previous query can linger until the new ones arrive; click the one we mean.
  await page.getByTestId('food-search-result').filter({ hasText: NAMES[query] ?? query }).first().click();
  // The previous grams page may still be sliding out.
  await expect(page.getByTestId('food-search-grams')).toHaveCount(1);
  await page.getByTestId('food-search-grams').fill(grams);
  await page.getByTestId('food-search-add').click();
}

test.describe('Add sheet with the food catalog', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('entry-catalog');
    seedFood('Zyx Flocken Zart', 372, 13.5);
    seedFood('Qjk banane roh', 90, 1.1);
  });

  test.beforeEach(() => {
    psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id}`);
  });

  test.afterAll(() => {
    if (!user?.id) return;
    psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id}`);
    psql(`DELETE FROM foods WHERE user_id = ${user.id}`);
  });

  test('builds a basket from searched foods and logs it with components', async ({ browser }) => {
    const { context, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    const dialog = await openAddFood(page);

    await pickFood(page, 'ZyxFlocken', '50');
    await pickFood(page, 'Qjkbanane', '120');

    // 50 g oats (186) + 120 g banana (108).
    await expect(dialog.getByTestId('basket-summary')).toContainText('294');
    await dialog.getByTestId('basket-summary').click();
    await expect(dialog.getByTestId('basket-line')).toHaveCount(2);

    // Changing the grams of a line updates the total.
    const grams = dialog.getByTestId('basket-grams').first();
    await grams.fill('100');
    await grams.blur();
    await expect(dialog.getByTestId('basket-summary')).toContainText('480');

    await dialog.getByTestId('basket-log').click();
    await expect(page.getByText('Logged 1 entry')).toBeVisible();

    const row = page.getByTestId('entry-row').filter({ hasText: 'Zyx Flocken Zart, Qjk banane roh' });
    await expect(row.getByTestId('entry-component-count')).toHaveText(/2 components/);
    await expect(row).toContainText('480');

    await row.click();
    await expect(page.getByTestId('meal-component')).toHaveCount(2);
    await context.close();
  });

  test('another day starts at 09:00 and the time is stored', async ({ browser }) => {
    const { context, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    const dialog = await openAddFood(page);

    await dialog.getByTestId('add-when').click();
    await expect(dialog.getByTestId('entry-form-time-input')).toHaveValue('');
    await dialog.locator('[data-testid="when-page"] input[type="date"]').fill(PAST);
    await expect(dialog.getByTestId('entry-form-time-input')).toHaveValue('09:00');
    await dialog.getByTestId('sheet-back').click();

    await dialog.getByTestId('add-manual').click();
    await dialog.locator('input[placeholder="Breakfast, snack..."]').fill('Old dinner');
    await dialog.locator('#entry-calories').fill('650');
    await dialog.getByRole('button', { name: 'Log', exact: true }).click();
    await expect(page.getByText('Entry tracked')).toBeVisible();

    const stored = psql(
      `SELECT entry_date::text || ' ' || to_char(eaten_at AT TIME ZONE 'UTC', 'HH24:MI') FROM calorie_entries WHERE user_id = ${user.id} AND entry_name = 'Old dinner'`,
    );
    expect(stored).toBe(`${PAST} 09:00`);
    await context.close();
  });

  test('today without a time leaves the eaten time to the moment of tracking', async ({ browser }) => {
    const { context, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    const dialog = await openManualEntry(page);

    await dialog.locator('input[placeholder="Breakfast, snack..."]').fill('Right now');
    await dialog.locator('#entry-calories').fill('100');
    await dialog.getByRole('button', { name: 'Log', exact: true }).click();
    await expect(page.getByText('Entry tracked')).toBeVisible();

    expect(psql(`SELECT eaten_at IS NULL FROM calorie_entries WHERE user_id = ${user.id} AND entry_name = 'Right now'`)).toBe('t');
    expect(psql(`SELECT entry_date::text FROM calorie_entries WHERE user_id = ${user.id} AND entry_name = 'Right now'`)).toBe(TODAY);
    await context.close();
  });

  test('undoing a delete brings the components and the time back', async ({ browser }) => {
    const { context, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');
    const dialog = await openAddFood(page);
    await pickFood(page, 'ZyxFlocken', '50');
    await pickFood(page, 'Qjkbanane', '120');
    await dialog.getByTestId('add-when').click();
    await dialog.getByTestId('entry-form-time-input').fill('07:30');
    await dialog.getByTestId('sheet-back').click();
    await dialog.getByTestId('basket-log').click();
    await expect(page.getByText('Logged 1 entry')).toBeVisible();

    await page.getByTestId('entry-row').first().click();
    await page.getByTestId('meal-delete').click();
    await page.getByTestId('meal-delete-confirm').click();
    await expect(page.getByTestId('entry-row')).toHaveCount(0);

    await page.getByTestId('toast').getByRole('button', { name: 'Undo', exact: true }).click();
    const restored = page.getByTestId('entry-row').first();
    await expect(restored.getByTestId('entry-component-count')).toHaveText(/2 components/);
    await expect(restored).toContainText('294');
    expect(psql(`SELECT to_char(eaten_at AT TIME ZONE 'UTC', 'HH24:MI') FROM calorie_entries WHERE user_id = ${user.id}`)).toBe('07:30');
    await context.close();
  });
});
