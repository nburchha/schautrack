import { test, expect } from '@playwright/test';
import { createIsolatedUser } from './fixtures/helpers';
import { selectDay } from './fixtures/today';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3001';
let user: { email: string; password: string; id: string };

/** Find the Daily Notes settings card and its toggle button. */
async function getNotesToggle(page: import('@playwright/test').Page) {
  // The h3 "Daily Notes" is inside a Card. Go up to the card, then find the toggle sibling.
  const heading = page.getByRole('heading', { name: 'Daily Notes' });
  // The Daily Notes settings card carries data-testid="note-settings-card";
  // its only button is the enable/disable toggle.
  const card = page.getByTestId('note-settings-card');
  const toggle = card.locator('button').first();
  return { heading, toggle };
}

test.describe.serial('Daily Notes', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('notes');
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

  test('enable notes and write a note', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page, '/settings/tracking');

    const { heading, toggle } = await getNotesToggle(page);
    await heading.scrollIntoViewIfNeeded();

    // Ensure notes are enabled
    const description = page.getByText('Write a daily note');
    const isEnabled = await description.isVisible({ timeout: 2000 }).catch(() => false);
    if (!isEnabled) {
      await toggle.click();
      await page.waitForTimeout(500);
      await expect(description).toBeVisible();
    }

    // Go to Today
    await page.goto(`${baseURL}/today`);
    await page.waitForURL(/\/today/);

    // The note is one row; it opens the editor page
    await expect(page.getByTestId('note-row')).toBeVisible({ timeout: 5000 });
    await page.getByTestId('note-row').click();
    const textarea = page.getByTestId('note-input');
    await expect(textarea).toBeVisible({ timeout: 5000 });

    // Write a note; it autosaves after a 1s pause or on blur
    const testNote = `E2E test note ${Date.now()}`;
    await textarea.fill(testNote);
    await textarea.blur();

    // Back on Today the row previews the note
    await page.goBack();
    await expect(page.getByTestId('note-row')).toContainText(testNote, { timeout: 8000 });

    // Reload and verify persistence
    await page.reload();
    await page.waitForURL(/\/today/);
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByTestId('note-row')).toContainText(testNote, { timeout: 10000 });

    // Clear the note
    await page.getByTestId('note-row').click();
    await page.getByTestId('note-input').fill('');
    await page.getByTestId('note-input').blur();
    await page.goBack();
    await expect(page.getByTestId('note-row')).toContainText('Add a note', { timeout: 8000 });

    await ctx.close();
  });

  test('notes are date-specific', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    await expect(page.getByTestId('note-row')).toBeVisible({ timeout: 15000 });

    // Write note for today
    const todayNote = `Today note ${Date.now()}`;
    await page.getByTestId('note-row').click();
    await page.getByTestId('note-input').fill(todayNote);
    await page.getByTestId('note-input').blur();
    await page.goBack();
    await expect(page.getByTestId('note-row')).toContainText(todayNote, { timeout: 8000 });

    // Another day has its own (empty) note
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    await selectDay(page, yesterday);
    await expect(page.getByTestId('note-row')).toContainText('Add a note', { timeout: 8000 });
    await expect(page.getByTestId('note-row')).not.toContainText(todayNote);

    // Clean up
    await selectDay(page, new Date().toISOString().split('T')[0]);
    await page.getByTestId('note-row').click();
    await page.getByTestId('note-input').fill('');
    await page.getByTestId('note-input').blur();
    await page.waitForTimeout(500);

    await ctx.close();
  });

  test('disable notes hides editor', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page, '/settings/tracking');

    const { heading, toggle } = await getNotesToggle(page);
    await heading.scrollIntoViewIfNeeded();

    // Ensure notes are enabled first
    const description = page.getByText('Write a daily note');
    const isEnabled = await description.isVisible({ timeout: 2000 }).catch(() => false);
    if (!isEnabled) {
      await toggle.click();
      await page.waitForTimeout(500);
    }

    // Disable notes
    await toggle.click();
    await page.waitForTimeout(500);

    // Go to dashboard — note editor should not be visible
    await page.goto(`${baseURL}/today`);
    await page.waitForURL(/\/today/);
    await expect(page.getByTestId('todos-section').or(page.getByTestId('entry-sections')).first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId('note-row')).toHaveCount(0);

    // Re-enable notes for other tests
    await page.goto(`${baseURL}/settings/tracking`);
    await page.waitForURL(/\/settings/);
    const { heading: h2, toggle: t2 } = await getNotesToggle(page);
    await h2.scrollIntoViewIfNeeded();
    await t2.click();
    await page.waitForTimeout(500);

    await ctx.close();
  });

  test('the note autosaves after a pause, without leaving the field', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    await page.getByTestId('note-row').click();
    const textarea = page.getByTestId('note-input');
    await expect(textarea).toBeVisible({ timeout: 10000 });

    // Type something unique and wait out the 1s debounce — no blur.
    const noteContent = `Autosave test ${Date.now()}`;
    await textarea.fill(noteContent);
    await expect.poll(async () => {
      const res = await page.request.get(`${baseURL}/api/notes/day?date=${new Date().toISOString().split('T')[0]}`);
      return res.ok() ? JSON.stringify(await res.json()) : '';
    }, { timeout: 8000 }).toContain(noteContent);

    // Clean up
    await textarea.fill('');
    await textarea.blur();
    await page.waitForTimeout(1000);

    await ctx.close();
  });

  test('clearing note removes it after reload', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    await page.getByTestId('note-row').click();
    const textarea = page.getByTestId('note-input');
    await expect(textarea).toBeVisible({ timeout: 10000 });

    // Write a note
    const noteContent = `Clear test ${Date.now()}`;
    await textarea.fill(noteContent);
    await textarea.blur();
    await page.goBack();
    await expect(page.getByTestId('note-row')).toContainText(noteContent, { timeout: 8000 });

    // Clear the note text
    await page.getByTestId('note-row').click();
    await page.getByTestId('note-input').fill('');
    await page.getByTestId('note-input').blur();
    await page.goBack();
    await expect(page.getByTestId('note-row')).toContainText('Add a note', { timeout: 8000 });

    // Reload and verify the note is empty
    await page.reload();
    await page.waitForURL(/\/today/);
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByTestId('note-row')).toContainText('Add a note', { timeout: 10000 });

    await ctx.close();
  });

  test('character limit is enforced', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    await page.getByTestId('note-row').click();
    const textarea = page.getByTestId('note-input');
    await expect(textarea).toBeVisible({ timeout: 10000 });

    // Check maxLength attribute
    await expect(textarea).toHaveAttribute('maxLength', '10000');

    // Verify counter is visible
    await expect(page.getByText('0/10000')).toBeVisible();

    await ctx.close();
  });
});
