import { test, expect } from '@playwright/test';
import { psql, createIsolatedUser, addFoodTrigger } from './fixtures/helpers';
import { openPerson } from './fixtures/today';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3001';
let viewer: { email: string; password: string; id: string };
let owner: { email: string; password: string; id: string };

const TODAY = new Date().toLocaleDateString('en-CA', { timeZone: 'UTC' });

const TEST_NOTE_CONTENT = 'E2E linked-user note test';
const TEST_ENTRY_AMOUNT = 500;
const TEST_WEIGHT = 70.5;
const TEST_TODO_NAME = 'E2E linked-user todo';

test.describe('Linked User Data', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(() => {
    viewer = createIsolatedUser('linked-data-viewer');
    owner = createIsolatedUser('linked-data-owner');

    // Enable todos and notes for the owner
    psql(`UPDATE users SET todos_enabled = true, notes_enabled = true WHERE id = ${owner.id}`);

    // Ensure an accepted link exists from viewer to owner
    psql(`
      INSERT INTO account_links (requester_id, target_id, status)
      VALUES (${viewer.id}, ${owner.id}, 'accepted')
      ON CONFLICT DO NOTHING
    `);

    // Sharing is opt-in and defaults off; grant full sharing in both directions
    // so this spec's existing assertions (which predate granular sharing) pass.
    psql(`UPDATE account_links
      SET requester_shares = '{"nutrition":true,"weight":true,"todos":true,"notes":true}'::jsonb,
          target_shares    = '{"nutrition":true,"weight":true,"todos":true,"notes":true}'::jsonb
      WHERE (requester_id = ${viewer.id} AND target_id = ${owner.id})
         OR (requester_id = ${owner.id} AND target_id = ${viewer.id})`);

    // createIsolatedUser already cleaned data — insert fresh test data for the owner
    psql(`INSERT INTO calorie_entries (user_id, entry_date, amount, entry_name) VALUES (${owner.id}, '${TODAY}', ${TEST_ENTRY_AMOUNT}, 'E2E test meal')`);
    psql(`INSERT INTO weight_entries (user_id, entry_date, weight) VALUES (${owner.id}, '${TODAY}', ${TEST_WEIGHT}) ON CONFLICT (user_id, entry_date) DO UPDATE SET weight = ${TEST_WEIGHT}`);
    psql(`INSERT INTO daily_notes (user_id, note_date, content) VALUES (${owner.id}, '${TODAY}', '${TEST_NOTE_CONTENT}') ON CONFLICT (user_id, note_date) DO UPDATE SET content = '${TEST_NOTE_CONTENT}'`);
    psql(`INSERT INTO todos (user_id, name, schedule) VALUES (${owner.id}, '${TEST_TODO_NAME}', '{"type":"daily"}') ON CONFLICT DO NOTHING`);
  });

  test.afterAll(() => {
    if (!viewer?.id || !owner?.id) return;
    psql(`DELETE FROM account_links WHERE (requester_id = ${viewer.id} AND target_id = ${owner.id}) OR (requester_id = ${owner.id} AND target_id = ${viewer.id})`);
  });

  /** Log in as the viewer and open the owner's day (Settings › linked person). */
  async function switchToOwner(page: import('@playwright/test').Page) {
    await page.goto(`${baseURL}/login`);
    await page.waitForLoadState('domcontentloaded');
    await page.getByLabel('Email').fill(viewer.email);
    await page.getByLabel('Password').fill(viewer.password);
    await page.getByRole('button', { name: 'Log In' }).click();
    await page.waitForURL(/\/today/, { timeout: 15000 });
    await openPerson(page, viewer.id, owner.id);
  }

  test('view linked user entries — read-only, no Add control', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await switchToOwner(page);

    const entries = page.getByTestId('entry-sections');
    await expect(entries).toBeVisible({ timeout: 5000 });
    await expect(entries.getByText('E2E test meal')).toBeVisible({ timeout: 5000 });
    await expect(entries.getByTestId('entry-row').getByText(String(TEST_ENTRY_AMOUNT), { exact: true })).toBeVisible({ timeout: 5000 });

    // A friend's day is read-only: no add-food control, so no way into the Add sheet, and no delete.
    await expect(page.getByTestId('person-day').locator('[data-testid="add-button"], [data-testid="sidebar-add"]')).toHaveCount(0);
    await expect(page.getByTestId('today-edit')).toHaveCount(0);
    await expect(entries.getByRole('button', { name: /delete/i })).toHaveCount(0);
    await ctx.close();
  });

  test('view linked user weight', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await switchToOwner(page);

    const body = page.getByTestId('body-section');
    await expect(body).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('weight-value')).toContainText(Number(TEST_WEIGHT).toFixed(1), { timeout: 5000 });

    // Read-only: the row is not a button that opens the weight sheet.
    await expect(body.getByRole('button')).toHaveCount(0);
    await ctx.close();
  });

  test('view linked user todos', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await switchToOwner(page);

    await expect(page.getByTestId('todos-section')).toBeVisible({ timeout: 8000 });
    await expect(page.getByText(TEST_TODO_NAME).first()).toBeVisible({ timeout: 8000 });
    // Nobody else's todo can be ticked, and there is nothing to manage.
    await expect(page.getByTestId('todos-manage')).toHaveCount(0);
    await expect(page.getByTestId('todo-row').first().getByRole('checkbox')).toBeDisabled();
    await ctx.close();
  });

  test('view linked user notes — visible but not editable', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await switchToOwner(page);

    const note = page.getByTestId('note-row');
    await expect(note).toBeVisible({ timeout: 8000 });
    await expect(note).toContainText(TEST_NOTE_CONTENT, { timeout: 8000 });
    // Not a link into the editor, and no textarea.
    await expect(page.getByTestId('note-input')).toHaveCount(0);
    await expect(note.locator('a')).toHaveCount(0);
    await ctx.close();
  });
});
