import { expect, type Locator, type Page } from '@playwright/test';
import { openAddFood, openManualEntry, psql } from './helpers';

/** Log a Direkteintrag through the Add sheet's manual page. The sheet closes when it is logged. */
export async function addDirectEntry(
  page: Page,
  entry: { name?: string; kcal?: string | number; macros?: Partial<Record<'protein' | 'carbs' | 'fat' | 'fiber' | 'sugar', string | number>> },
) {
  const dialog = await openManualEntry(page);
  if (entry.name) await dialog.locator('input[placeholder="Breakfast, snack..."]').fill(entry.name);
  if (entry.kcal != null) await dialog.locator('#entry-calories').fill(String(entry.kcal));
  for (const [key, value] of Object.entries(entry.macros ?? {})) await dialog.locator(`#entry-macro-${key}`).fill(String(value));
  await dialog.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(dialog).toBeHidden({ timeout: 10000 });
}

/** Log one catalog food (search → grams → basket → Log) as an entry with a component. */
export async function addCatalogFood(page: Page, { query, grams = 100, resultName }: { query: string; grams?: number; resultName?: string | RegExp }) {
  const dialog = await openAddFood(page);
  await dialog.getByTestId('food-search-input').fill(query);
  const results = dialog.getByTestId('food-search-result');
  await (resultName ? results.filter({ hasText: resultName }).first() : results.first()).click();
  const input = dialog.getByTestId('food-search-grams');
  await input.fill(String(grams));
  await dialog.getByTestId('food-search-add').click();
  await dialog.getByTestId('basket-log').click();
  await expect(dialog).toBeHidden({ timeout: 10000 });
}

/** The row of an entry on the Today list (or a linked person's day), by its name. */
export function entryRow(page: Page, name: string | RegExp): Locator {
  return page.getByTestId('entry-row').filter({ hasText: name });
}

/** Open an entry's detail page from its row. */
export async function openEntry(page: Page, name: string | RegExp) {
  await entryRow(page, name).first().click();
  await expect(page.getByTestId('meal-title')).toBeVisible({ timeout: 10000 });
}

/**
 * Open a linked person's (read-only) day: /settings/linked/:linkId. The link id
 * is looked up by the two user ids, so a spec only needs the accounts it made.
 */
export async function openPerson(page: Page, viewerId: string | number, ownerId: string | number) {
  const linkId = psql(
    `SELECT id FROM account_links WHERE status = 'accepted'
       AND ((requester_id = ${viewerId} AND target_id = ${ownerId}) OR (requester_id = ${ownerId} AND target_id = ${viewerId}))
     LIMIT 1`,
  );
  await page.goto(`/settings/linked/${linkId}`);
  await expect(page.getByTestId('person-day')).toBeVisible({ timeout: 15000 });
}

/** Delete an entry the way a desktop user does: open it, Delete entry, confirm. Lands back on Today. */
export async function deleteEntry(page: Page, name: string | RegExp) {
  await openEntry(page, name);
  await page.getByTestId('meal-delete').click();
  await page.getByTestId('meal-delete-confirm').click();
  await expect(page.getByTestId('entry-detail')).toBeHidden({ timeout: 10000 });
}

/** Record (or change) the day's weigh-in through the weight sheet. */
export async function logWeight(page: Page, weight: string | number, bodyFat?: string | number) {
  await page.getByTestId('weight-row').click();
  const sheet = page.getByTestId('weight-sheet');
  await expect(sheet).toBeVisible({ timeout: 10000 });
  await sheet.getByLabel(/Weight in/).fill(String(weight));
  if (bodyFat != null) await sheet.getByLabel(/Body fat/i).fill(String(bodyFat));
  await sheet.getByTestId('weight-save').click();
  await expect(sheet).toBeHidden({ timeout: 10000 });
}

/** Select a day on Today: its week-strip cell when in view, else by URL. */
export async function selectDay(page: Page, date: string) {
  const cell = page.getByTestId(`week-day-${date}`);
  if (await cell.isVisible().catch(() => false)) await cell.click();
  else await page.goto(`/today?date=${date}`);
  await expect(page.getByTestId(`week-day-${date}`)).toHaveAttribute('aria-pressed', 'true', { timeout: 10000 });
}
