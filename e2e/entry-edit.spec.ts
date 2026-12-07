import { test, expect, type Page } from '@playwright/test';
import { createIsolatedUser } from './fixtures/helpers';
import { addDirectEntry, entryRow, openEntry } from './fixtures/today';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3001';
let user: { email: string; password: string; id: string };

test.describe('Entry edit on the detail page', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('entry-edit');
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

  async function createEntry(page: Page, name: string) {
    await addDirectEntry(page, { name, kcal: 200 });
    await expect(page.getByText('Entry tracked')).toBeVisible({ timeout: 5000 });
    await expect(entryRow(page, name)).toBeVisible({ timeout: 10000 });
  }

  /** Commit a detail-page field the way the keyboard does. */
  async function setField(page: Page, testId: string, value: string) {
    const input = page.getByTestId(testId);
    await expect(input).toBeVisible({ timeout: 5000 });
    await input.fill(value);
    await input.press('Enter');
  }

  test('edit entry name on its page', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);
    await createEntry(page, 'Edit test name');

    await openEntry(page, 'Edit test name');
    await setField(page, 'meal-name-input', 'Renamed entry');

    // The page's title and, after going back, the row follow.
    await expect(page.getByTestId('meal-title')).toHaveText('Renamed entry', { timeout: 5000 });
    await page.goBack();
    await expect(entryRow(page, 'Renamed entry')).toBeVisible({ timeout: 5000 });

    // Clean up
    await openEntry(page, 'Renamed entry');
    await page.getByTestId('meal-delete').click();
    await page.getByTestId('meal-delete-confirm').click();
    await expect(entryRow(page, 'Renamed entry')).toHaveCount(0, { timeout: 5000 });

    await ctx.close();
  });

  /**
   * Find a just-created entry by name without knowing which calendar day the
   * server filed it under. Entry dates are resolved in the user's timezone,
   * which need not match the runner's, so probe yesterday/today/tomorrow.
   */
  async function findEntryByName(page: Page, name: string): Promise<{ id: number; date: string }> {
    const now = Date.now();
    for (const offset of [0, -1, 1]) {
      const date = new Date(now + offset * 86400000).toISOString().split('T')[0];
      const res = await page.request.get(`${baseURL}/entries/day?date=${date}`);
      if (!res.ok()) continue;
      const body = await res.json();
      const hit = (body.entries || []).find((e: { name: string | null }) => e.name === name);
      if (hit) return { id: hit.id, date };
    }
    throw new Error(`entry ${name} not found on any nearby date`);
  }

  /**
   * Regression for #303.
   *
   * POST /entries/:id/update decodes into map[string]any and used to coerce
   * every value with fmt.Sprintf("%v", …) before inspecting it, which renders
   * a JSON null as the four-character string "<nil>". The entry-name path did
   * not compare against that sentinel (the amount and macro paths did), so
   * {"name": null} — the documented way to clear the name — renamed the entry
   * to <nil> and the card rendered those four characters to the user.
   *
   * The SPA itself sends "" when the inline editor is emptied, so this state is
   * only reachable from a client that sends a real JSON null; hence the direct
   * request rather than a UI interaction.
   */
  test('clearing a name with an explicit JSON null does not render <nil>', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);
    await createEntry(page, 'Null name test');

    const entry = await findEntryByName(page, 'Null name test');

    const { token } = await (await page.request.get(`${baseURL}/api/csrf`)).json();
    const res = await page.request.post(`${baseURL}/entries/${entry.id}/update`, {
      data: { name: null },
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
    });
    expect(res.status()).toBe(200);

    // The server's own view of the entry: the name is cleared, not renamed.
    const updated = await res.json();
    expect(updated.entry.name).toBeNull();

    // And the card the user sees renders the unnamed placeholder, never <nil>.
    // Deliberately not waitForLoadState('networkidle'): the dashboard holds an
    // SSE stream open, so the network never goes idle.
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    await expect(entryRow(page, '—').first()).toBeVisible({ timeout: 10000 });
    await expect(entryRow(page, 'Null name test')).toHaveCount(0);
    await expect(page.getByText('<nil>')).toHaveCount(0);

    await page.request.post(`${baseURL}/entries/${entry.id}/delete`, {
      headers: { 'X-CSRF-Token': token },
    });
    await ctx.close();
  });

  test('clearing a name through the inline editor does not render <nil>', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);
    await createEntry(page, 'Empty name test');

    // Grab the id while the entry is still findable by name — once the name is
    // cleared there is nothing left to look it up by.
    const entry = await findEntryByName(page, 'Empty name test');
    await openEntry(page, 'Empty name test');
    await setField(page, 'meal-name-input', '');

    // The page falls back to its untitled heading, and no <nil> appears anywhere.
    await expect(page.getByTestId('meal-title')).not.toHaveText('Empty name test', { timeout: 10000 });
    await expect(page.getByText('<nil>')).toHaveCount(0);

    const { token } = await (await page.request.get(`${baseURL}/api/csrf`)).json();
    await page.request.post(`${baseURL}/entries/${entry.id}/delete`, {
      headers: { 'X-CSRF-Token': token },
    });
    await ctx.close();
  });

  test('edit entry calorie value on its page', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);
    await createEntry(page, 'Cal edit test');

    await openEntry(page, 'Cal edit test');
    await setField(page, 'entry-amount-input', '99');

    await expect(page.getByTestId('entry-kcal')).toContainText('99', { timeout: 5000 });
    await expect(page.getByTestId('entry-amount-input')).toHaveValue('99');

    // Clean up
    await page.getByTestId('meal-delete').click();
    await page.getByTestId('meal-delete-confirm').click();

    await ctx.close();
  });
});
